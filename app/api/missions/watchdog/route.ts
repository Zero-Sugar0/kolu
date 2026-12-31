import { requeueStaleTriggerEvents } from "@/lib/agent-events/service";
import { sweepFollowups } from "@/lib/followups/sweep";
import { runMissionWatchdog } from "@/lib/missions/watchdog";
import { verifyQStashAppRouter } from "@/lib/qstash/verify";
import { recoverStaleRecipeRuns } from "@/lib/recipes/dispatch";

// Called hourly by QStash. verifyQStashAppRouter rejects any request whose
// signature does not match. The same tick also re-queues agent events that
// stopped moving, so a lost event is retried within the hour, and recovers
// follow-ups that never queued or got stuck.
export const maxDuration = 300;

async function handler(): Promise<Response> {
  const missions = await runMissionWatchdog();
  const events = await requeueStaleTriggerEvents();
  const followups = await sweepFollowups();
  const recipes = await recoverStaleRecipeRuns();
  return Response.json({ events, followups, missions, recipes });
}

export const POST = verifyQStashAppRouter(handler);
