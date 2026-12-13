import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";
import { requeueStaleTriggerEvents } from "@/lib/agent-events/service";
import { runMissionWatchdog } from "@/lib/missions/watchdog";

// Called every 15 minutes by QStash. verifySignatureAppRouter rejects any request whose
// signature does not match. The same tick also re-queues agent events that
// stopped moving, so a lost event is retried within the hour.
export const maxDuration = 300;

async function handler(): Promise<Response> {
  const missions = await runMissionWatchdog();
  const events = await requeueStaleTriggerEvents();
  return Response.json({ events, missions });
}

export const POST = verifySignatureAppRouter(handler);
