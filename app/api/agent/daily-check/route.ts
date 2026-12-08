import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";
import {
  ownersToReview,
  runCheckIn,
  runDailyCheck,
  runDigest,
} from "@/lib/agent-runs/daily-check";
import {
  isDueForCheckIn,
  isDueForDailyCheck,
  isDueForDigest,
} from "@/lib/agent-runs/daily-rules";
import {
  continueDailyCheck,
  dailyCheckOrigin,
  ensureDailyCheckFromEnv,
} from "@/lib/agent-runs/schedule";

// Called hourly by QStash, and again immediately while owners are still due.
// QStash signs each request; verifySignatureAppRouter rejects anything else.
// Each owner gets up to three passes, chosen by code checks before any model
// call: the daily review, a timed check-in, and a digest. Everything starts
// off, and an owner turns on what they want.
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
    const page = await ownersToReview(afterId);
    if (page.length === 0) {
      break;
    }
    afterId = page.at(-1)?.id;
    for (const owner of page) {
      if (Date.now() - started > BUDGET_MS) {
        paused = true;
        break;
      }
      const timeZone = owner.timeZone || "UTC";
      // "Once a day" is the morning review; "every 4 hours" is a timed check-in.
      const morning =
        owner.checkInFrequency === "daily" &&
        isDueForDailyCheck({
          lastRunAt: owner.lastDailyCheckAt,
          now,
          timeZone,
        });
      const checkIn = isDueForCheckIn({
        checkInFrequency: owner.checkInFrequency,
        lastCheckInAt: owner.lastCheckInAt,
        now,
        timeZone,
      });
      const digest = isDueForDigest({
        digestFrequency: owner.digestFrequency,
        lastDigestAt: owner.lastDigestAt,
        now,
        timeZone,
      });
      if (!(morning || checkIn || digest)) {
        continue;
      }
      checked += 1;
      // One pass after another, so a failure does not start the next run early.
      for (const [due, pass] of [
        [morning, runDailyCheck],
        [checkIn, runCheckIn],
        [digest, runDigest],
      ] as const) {
        if (!due) {
          continue;
        }
        try {
          // biome-ignore lint/performance/noAwaitInLoops: owners are checked in turn
          if (await pass(owner.id, now)) {
            ran += 1;
          }
        } catch (error) {
          console.error("[proactive] pass failed", {
            errorName: error instanceof Error ? error.name : "UnknownError",
          });
        }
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
