import { after } from "next/server";

export const maxDuration = 300;

// The bot module is loaded lazily so a missing REDIS_URL is reported as a
// clear 503 with a log line, instead of crashing the route on import.
export async function POST(request: Request): Promise<Response> {
  if (
    !process.env.TELEGRAM_BOT_TOKEN ||
    !process.env.TELEGRAM_WEBHOOK_SECRET_TOKEN
  ) {
    console.error("[telegram-webhook] credentials missing", {
      missing: "TELEGRAM_BOT_TOKEN or TELEGRAM_WEBHOOK_SECRET_TOKEN",
    });
    return Response.json(
      { error: "Telegram bot credentials are not configured." },
      { status: 503 }
    );
  }
  if (!process.env.REDIS_URL) {
    console.error(
      "[telegram-webhook] REDIS_URL is missing; update not processed"
    );
    return Response.json(
      { error: "REDIS_URL is not set on this deployment." },
      { status: 503 }
    );
  }

  const { channelBot } = await import("@/lib/channels/bot");
  if (!channelBot.webhooks.telegram) {
    console.error("[telegram-webhook] Telegram adapter is not registered");
    return Response.json(
      { error: "Telegram bot credentials are not configured." },
      { status: 503 }
    );
  }
  console.info("[telegram-webhook] update received");
  return await channelBot.webhooks.telegram(request, {
    waitUntil: (task) => after(() => task),
  });
}
