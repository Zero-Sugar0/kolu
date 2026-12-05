import { after } from "next/server";

export const maxDuration = 300;

// Photon delivers iMessage messages here, signed with PHOTON_WEBHOOK_SECRET.
// The bot module loads lazily so a missing configuration is a clear 503.
export async function POST(request: Request): Promise<Response> {
  if (!(process.env.PHOTON_PROJECT_ID && process.env.PHOTON_API_KEY)) {
    console.error("[photon-webhook] credentials missing");
    return Response.json(
      { error: "Photon credentials are not configured." },
      { status: 503 }
    );
  }
  if (!process.env.PHOTON_WEBHOOK_SECRET) {
    console.error("[photon-webhook] PHOTON_WEBHOOK_SECRET is missing");
    return Response.json(
      { error: "PHOTON_WEBHOOK_SECRET is not set on this deployment." },
      { status: 503 }
    );
  }
  if (!process.env.REDIS_URL) {
    console.error(
      "[photon-webhook] REDIS_URL is missing; message not processed"
    );
    return Response.json(
      { error: "REDIS_URL is not set on this deployment." },
      { status: 503 }
    );
  }

  const { channelBot } = await import("@/lib/channels/bot");
  // The adapter exists only when Photon is configured, so check it here too.
  const handle = channelBot.webhooks.photon;
  if (!handle) {
    console.error("[photon-webhook] adapter is not running");
    return Response.json(
      { error: "iMessage is not running." },
      { status: 503 }
    );
  }
  console.info("[photon-webhook] event received");
  return await handle(request, {
    waitUntil: (task) => after(() => task),
  });
}
