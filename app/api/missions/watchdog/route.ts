import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";
import { runMissionWatchdog } from "@/lib/missions/watchdog";

// Called every 15 minutes by QStash. verifySignatureAppRouter rejects any request whose
// signature does not match.
export const maxDuration = 300;

async function handler(): Promise<Response> {
  return Response.json(await runMissionWatchdog());
}

export const POST = verifySignatureAppRouter(handler);
