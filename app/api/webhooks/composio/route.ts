import { createHmac, timingSafeEqual } from "node:crypto";
import { parseComposioTriggerMessage } from "@/lib/agent-events/parse";
import { queueTriggerEvent } from "@/lib/agent-events/service";
import { handleMailTriggerReply } from "@/lib/followups/reply";
import {
  rememberWebhookDelivery,
  webhookAlreadyProcessed,
} from "@/lib/webhooks/replay";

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

  if (await webhookAlreadyProcessed("composio", webhookId)) {
    return Response.json({ duplicate: true, received: true }, { status: 202 });
  }

  // The signature is good, so the event is real. Store it and queue the agent
  // run; the run is retried by QStash if it fails.
  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return Response.json(
      { error: "Webhook body is not JSON." },
      { status: 400 }
    );
  }
  const event = parseComposioTriggerMessage(body);
  if (!event) {
    // Not a trigger for a user we know about. Acknowledge so Composio stops.
    await rememberWebhookDelivery("composio", webhookId);
    return Response.json({ received: true, skipped: true }, { status: 202 });
  }
  try {
    const { duplicate } = await queueTriggerEvent(event);
    await handleMailTriggerReply({
      data: event.data,
      triggerSlug: event.triggerSlug,
      userId: event.userId,
    });
    await rememberWebhookDelivery("composio", webhookId);
    return Response.json({ duplicate, received: true }, { status: 202 });
  } catch (error) {
    console.error("[composio-webhook] could not queue event", {
      error,
      eventId: event.id,
    });
    // Non-2xx makes Composio retry the delivery.
    return Response.json({ error: "Could not queue event." }, { status: 500 });
  }
}
