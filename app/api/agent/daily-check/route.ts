import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";
import { ownersDueForCheck, runDailyCheck } from "@/lib/agent-runs/daily-check";
import { isDueForDailyCheck } from "@/lib/agent-runs/daily-rules";

// Called hourly by QStash. Runs the daily check for each owner whose 08:00 has come.
// QStash signs each request; verifySignatureAppRouter rejects anything else.
export const maxDuration = 300;
const MAX_OWNERS_PER_RUN = 20;

async function handler(): Promise<Response> {
  const now = new Date();
  const candidates = await ownersDueForCheck(now);
  const due = candidates
    .filter((owner) =>
      isDueForDailyCheck({
        lastRunAt: owner.lastDailyCheckAt,
        now,
        timeZone: owner.timeZone || "UTC",
      })
    )
    .slice(0, MAX_OWNERS_PER_RUN);

  let ran = 0;
  for (const owner of due) {
    try {
      // One owner after another keeps model cost and the time limit bounded.
      // biome-ignore lint/performance/noAwaitInLoops: owners are checked in turn
      if (await runDailyCheck(owner.id, now)) {
        ran += 1;
      }
    } catch (error) {
      console.error("[daily-check] owner check failed", {
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
    }
  }
  return Response.json({ due: due.length, ran });
}

export const POST = verifySignatureAppRouter(handler);
