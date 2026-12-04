import { after } from "next/server";
import { channelBot } from "@/lib/channels/bot";

export const maxDuration = 300;

export async function POST(request: Request): Promise<Response> {
  if (!process.env.SLACK_BOT_TOKEN || !process.env.SLACK_SIGNING_SECRET) {
    return Response.json(
      { error: "Slack bot credentials are not configured." },
      { status: 503 }
    );
  }

  return await channelBot.webhooks.slack(request, {
    waitUntil: (task) => after(() => task),
  });
}
