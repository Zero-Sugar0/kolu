import { requeueStaleTriggerEvents } from "@/lib/agent-events/service";
import { runMissionWatchdog } from "@/lib/missions/watchdog";
import { verifyQStashAppRouter } from "@/lib/qstash/verify";

// Called hourly by QStash. verifyQStashAppRouter rejects any request whose
// signature does not match. The same tick also re-queues agent events that
// stopped moving, so a lost event is retried within the hour.
export const maxDuration = 300;

async function handler(): Promise<Response> {
  const missions = await runMissionWatchdog();
  const events = await requeueStaleTriggerEvents();
  return Response.json({ events, missions });
}

export const POST = verifyQStashAppRouter(handler);
