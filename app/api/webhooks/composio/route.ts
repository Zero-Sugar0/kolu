import { createHmac, timingSafeEqual } from "node:crypto";

const MAX_CLOCK_SKEW_SECONDS = 300;

function signaturesMatch(secret: string, message: string, signatures: string) {
  const normalizedSecret = secret.startsWith("whsec_")
    ? Buffer.from(secret.slice("whsec_".length), "base64")
    : Buffer.from(secret, "utf8");
  const expected = createHmac("sha256", normalizedSecret)
    .update(message)
    .digest("base64");

  return signatures.split(" ").some((entry) => {
    const [version, signature] = entry.split(",", 2);
    if (version !== "v1" || !signature) {
      return false;
    }
    const received = Buffer.from(signature, "base64");
    const calculated = Buffer.from(expected, "base64");
    return (
      received.length === calculated.length &&
      timingSafeEqual(received, calculated)
    );
  });
}

export async function POST(request: Request) {
  const secret = process.env.COMPOSIO_WEBHOOK_SECRET;
  if (!secret) {
    return Response.json(
      { error: "Composio webhook verification is not configured." },
      { status: 503 }
    );
  }

  const webhookId = request.headers.get("webhook-id");
  const timestamp = request.headers.get("webhook-timestamp");
  const signatures = request.headers.get("webhook-signature");
  if (!webhookId || !timestamp || !signatures) {
    return Response.json(
      { error: "Missing webhook signature headers." },
      { status: 400 }
    );
  }

  const timestampSeconds = Number(timestamp);
  if (
    !Number.isFinite(timestampSeconds) ||
    Math.abs(Date.now() / 1000 - timestampSeconds) > MAX_CLOCK_SKEW_SECONDS
  ) {
    return Response.json(
      { error: "Webhook timestamp is invalid or expired." },
      { status: 401 }
    );
  }

  const rawBody = await request.text();
  if (
    !signaturesMatch(secret, `${webhookId}.${timestamp}.${rawBody}`, signatures)
  ) {
    return Response.json(
      { error: "Webhook signature is invalid." },
      { status: 401 }
    );
  }

  return Response.json({ received: true }, { status: 202 });
}
