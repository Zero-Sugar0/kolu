import { Receiver } from "@upstash/qstash";
import { resolveQStashVerifyUrl } from "./verify-url";

type QStashAppRouteHandler = (
  request: Request,
  context?: unknown
) => Response | Promise<Response>;

export function getQStashReceiver(): Receiver {
  const currentSigningKey = process.env.QSTASH_CURRENT_SIGNING_KEY;
  const nextSigningKey = process.env.QSTASH_NEXT_SIGNING_KEY;
  if (!(currentSigningKey && nextSigningKey)) {
    throw new Error("QStash signing keys are not configured.");
  }
  return new Receiver({ currentSigningKey, nextSigningKey });
}

export async function verifyQStashSignature(input: {
  body: string;
  request: Request;
  signature?: string;
}): Promise<void> {
  const signature =
    input.signature ?? input.request.headers.get("upstash-signature") ?? "";
  const upstashRegion = input.request.headers.get("upstash-region");
  await getQStashReceiver().verify({
    body: input.body,
    signature,
    url: resolveQStashVerifyUrl(input.request),
    ...(upstashRegion ? { upstashRegion } : {}),
  });
}

// App Router wrapper that checks the QStash JWT against the public URL.
// `@upstash/qstash` `verifySignatureAppRouter` skips the URL claim, and
// `Receiver.verify` rejects `request.url` behind Railway's reverse proxy.
export function verifyQStashAppRouter(handler: QStashAppRouteHandler) {
  return async (request: Request, context?: unknown) => {
    const signature = request.headers.get("upstash-signature");
    if (!signature) {
      return new Response("`Upstash-Signature` header is missing", {
        status: 403,
      });
    }

    const body = await request.clone().text();
    try {
      await verifyQStashSignature({ body, request, signature });
    } catch {
      return new Response("invalid signature", { status: 403 });
    }

    return handler(request, context);
  };
}
