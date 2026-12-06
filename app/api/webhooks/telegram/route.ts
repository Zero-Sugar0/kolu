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
  // The adapter exists only when its credentials are set (see lib/channels/bot.ts).
  const handle = channelBot.webhooks.telegram;
  if (!handle) {
    console.error("[telegram-webhook] adapter is not running");
    return Response.json(
      { error: "Telegram is not configured on this deployment." },
      { status: 503 }
    );
  }
  console.info("[telegram-webhook] update received");
  return await handle(request, {
    waitUntil: (task) => after(() => task),
  });
}
