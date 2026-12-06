import { after } from "next/server";

export const maxDuration = 300;

// The bot module is loaded lazily so a missing REDIS_URL is reported as a
// clear 503 with a log line, instead of crashing the route on import.
export async function POST(request: Request): Promise<Response> {
  if (!process.env.SLACK_BOT_TOKEN || !process.env.SLACK_SIGNING_SECRET) {
    console.error("[slack-webhook] credentials missing", {
      missing: "SLACK_BOT_TOKEN or SLACK_SIGNING_SECRET",
    });
    return Response.json(
      { error: "Slack bot credentials are not configured." },
      { status: 503 }
    );
  }
  if (!process.env.REDIS_URL) {
    console.error("[slack-webhook] REDIS_URL is missing; update not processed");
    return Response.json(
      { error: "REDIS_URL is not set on this deployment." },
      { status: 503 }
    );
  }

  const { channelBot } = await import("@/lib/channels/bot");
  // The adapter exists only when its credentials are set (see lib/channels/bot.ts).
  const handle = channelBot.webhooks.slack;
  if (!handle) {
    console.error("[slack-webhook] adapter is not running");
    return Response.json(
      { error: "Slack is not configured on this deployment." },
      { status: 503 }
    );
  }
  console.info("[slack-webhook] update received");
  return await handle(request, {
    waitUntil: (task) => after(() => task),
  });
}
