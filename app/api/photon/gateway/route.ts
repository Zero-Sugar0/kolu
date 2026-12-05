import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";
import { after } from "next/server";

// Run by QStash on a schedule (see lib/channels/photon-gateway.ts). Like the
// other QStash routes, verifySignatureAppRouter rejects any request whose
// upstash-signature header does not match.
//
// Hobby plans allow at most 300 seconds, so the listener stays under that. The
// schedule runs every five minutes, and the gateway resumes from its saved
// cursor, so the short gap between runs does not lose messages.
export const maxDuration = 300;
const LISTENER_MS = 240_000;

async function handler(): Promise<Response> {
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
    LISTENER_MS
  );
}

export const POST = verifySignatureAppRouter(handler);
