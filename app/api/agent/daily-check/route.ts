import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";
import { ownersDueForCheck, runDailyCheck } from "@/lib/agent-runs/daily-check";
import { isDueForDailyCheck } from "@/lib/agent-runs/daily-rules";
import {
  continueDailyCheck,
  dailyCheckOrigin,
  ensureDailyCheckFromEnv,
} from "@/lib/agent-runs/schedule";

// Called hourly by QStash, and again immediately while owners are still due.
// QStash signs each request; verifySignatureAppRouter rejects anything else.
export const maxDuration = 300;
const BUDGET_MS = 240_000;

async function handler(): Promise<Response> {
  await ensureDailyCheckFromEnv();
  const started = Date.now();
  const now = new Date();
  let afterId: string | undefined;
  let checked = 0;
  let ran = 0;
  let paused = false;

  while (!paused) {
    // biome-ignore lint/performance/noAwaitInLoops: pages are walked in order
    const page = await ownersDueForCheck(now, afterId);
    if (page.length === 0) {
      break;
    }
    afterId = page.at(-1)?.id;
    for (const owner of page) {
      if (Date.now() - started > BUDGET_MS) {
        paused = true;
        break;
      }
      if (
        !isDueForDailyCheck({
          lastRunAt: owner.lastDailyCheckAt,
          now,
          timeZone: owner.timeZone || "UTC",
        })
      ) {
        continue;
      }
      checked += 1;
      try {
        // One owner after another, so a failure does not start the next run early.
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
  }
  if (paused) {
    const origin = dailyCheckOrigin();
    if (origin) {
      await continueDailyCheck(origin);
    }
  }
  return Response.json({ checked, continued: paused, ran });
}

export const POST = verifySignatureAppRouter(handler);
