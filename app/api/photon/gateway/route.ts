import { after } from "next/server";

export const maxDuration = 800;

// For serverless hosts without a public webhook. A cron job calls this route
// more often than a listener lasts, and each call holds one Photon WebSocket
// open. CRON_SECRET stops anyone else from starting listeners on the API key.
export async function GET(request: Request): Promise<Response> {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return new Response("CRON_SECRET not configured", { status: 500 });
  }
  if (request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!(process.env.PHOTON_PROJECT_ID && process.env.PHOTON_API_KEY)) {
    return new Response("Photon is not configured", { status: 503 });
  }

  const { channelBot } = await import("@/lib/channels/bot");
  await channelBot.initialize();
  const adapter = channelBot.getAdapter("photon");
  if (!adapter) {
    return new Response("iMessage is not running", { status: 503 });
  }
  return adapter.startGatewayListener(
    { waitUntil: (task) => after(() => task) },
    600_000
  );
}
