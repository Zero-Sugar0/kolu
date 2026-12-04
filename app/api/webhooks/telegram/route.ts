import { after } from "next/server";
import { channelBot } from "@/lib/channels/bot";

export const maxDuration = 300;

export async function POST(request: Request): Promise<Response> {
  if (
    !process.env.TELEGRAM_BOT_TOKEN ||
    !process.env.TELEGRAM_WEBHOOK_SECRET_TOKEN
  ) {
    return Response.json(
      { error: "Telegram bot credentials are not configured." },
      { status: 503 }
    );
  }

  return await channelBot.webhooks.telegram(request, {
    waitUntil: (task) => after(() => task),
  });
}
