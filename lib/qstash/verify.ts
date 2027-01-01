import "server-only";

import { Receiver } from "@upstash/qstash";
import {
  qstashJwtId,
  rememberWebhookDelivery,
  webhookAlreadyProcessed,
} from "@/lib/webhooks/replay";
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

    const replayId = qstashJwtId(signature);
    if (replayId && (await webhookAlreadyProcessed("qstash", replayId))) {
      return new Response(null, { status: 200 });
    }

    const response = await handler(request, context);
    if (replayId && response.ok) {
      await rememberWebhookDelivery("qstash", replayId, 10 * 60 * 1000);
    }
    return response;
  };
}

export function qstashRequestId(request: Request): string | null {
  return qstashJwtId(request.headers.get("upstash-signature") ?? "");
}

// Manual QStash routes verify the signature themselves. This wrapper skips a
// delivery that already succeeded and records the JWT id after a 2xx, so a
// provider retry of a failed attempt still runs.
export async function withQStashReplay(
  request: Request,
  handler: () => Promise<Response>
): Promise<Response> {
  const replayId = qstashRequestId(request);
  if (replayId && (await webhookAlreadyProcessed("qstash", replayId))) {
    return Response.json({ duplicate: true, received: true });
  }
  const response = await handler();
  if (replayId && response.ok) {
    await rememberWebhookDelivery("qstash", replayId, 10 * 60 * 1000);
  }
  return response;
}
