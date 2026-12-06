import { after } from "next/server";

export const maxDuration = 300;

// Meta calls this URL twice: GET for the verification handshake when the webhook is
// set up, and POST for every message. The adapter checks Meta's signature (POST) and
// the verify token (GET). Both are rejected here when WhatsApp is not configured, so
// a missing setting is a clear 503 rather than a silent failure.
const NOT_CONFIGURED =
  "WhatsApp is not configured on this deployment. Set the WHATSAPP_* variables.";

function missingSettings(): string | null {
  for (const name of [
    "WHATSAPP_ACCESS_TOKEN",
    "WHATSAPP_APP_SECRET",
    "WHATSAPP_PHONE_NUMBER_ID",
    "WHATSAPP_VERIFY_TOKEN",
  ]) {
    if (!process.env[name]) {
      return name;
    }
  }
  return null;
}

export async function GET(request: Request): Promise<Response> {
  const missing = missingSettings();
  if (missing) {
    console.error("[whatsapp-webhook] setting missing", { missing });
    return Response.json({ error: NOT_CONFIGURED }, { status: 503 });
  }
  const { channelBot } = await import("@/lib/channels/bot");
  const handle = channelBot.webhooks.whatsapp;
  if (!handle) {
    return Response.json({ error: NOT_CONFIGURED }, { status: 503 });
  }
  return await handle(request);
}

export async function POST(request: Request): Promise<Response> {
  const missing = missingSettings();
  if (missing) {
    console.error("[whatsapp-webhook] setting missing", { missing });
    return Response.json({ error: NOT_CONFIGURED }, { status: 503 });
  }
  if (!process.env.REDIS_URL) {
    console.error(
      "[whatsapp-webhook] REDIS_URL is missing; message not processed"
    );
    return Response.json(
      { error: "REDIS_URL is not set on this deployment." },
      { status: 503 }
    );
  }
  const { channelBot } = await import("@/lib/channels/bot");
  const handle = channelBot.webhooks.whatsapp;
  if (!handle) {
    return Response.json({ error: NOT_CONFIGURED }, { status: 503 });
  }
  console.info("[whatsapp-webhook] event received");
  return await handle(request, {
    waitUntil: (task) => after(() => task),
  });
}
