import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";
import {
  ownersToReview,
  runCheckIn,
  runDailyCheck,
  runDigest,
} from "@/lib/agent-runs/daily-check";
import {
  clearOwnerFailures,
  recordOwnerFailure,
} from "@/lib/agent-runs/failures";
import {
  dueKinds,
  isSuspended,
  type OwnerSchedule,
} from "@/lib/agent-runs/owner-due";
import {
  continueDailyCheck,
  dailyCheckOrigin,
  ensureDailyCheckFromEnv,
} from "@/lib/agent-runs/schedule";

// Called hourly by QStash. QStash signs each request; verifySignatureAppRouter rejects
// anything else. Each owner gets up to three passes, chosen by code checks before any
// model call: the daily review, a timed check-in, and a digest. Everything starts off.
export const maxDuration = 300;
const BUDGET_MS = 240_000;

type Owner = OwnerSchedule & {
  id: string;
  proactiveFailedAt: Date | null;
  proactiveFailures: number;
};

// Whether any owner after this point is still due, so a follow-up run is only scheduled
// when there is work for it.
async function anyDueAfter(
  afterId: string | undefined,
  now: Date
): Promise<boolean> {
  const next = await ownersToReview(afterId);
  return next.some((owner) => {
    if (
      isSuspended({
        failedAt: owner.proactiveFailedAt,
        failures: owner.proactiveFailures,
        now,
      })
    ) {
      return false;
    }
    const kinds = dueKinds(owner, now);
    return kinds.morning || kinds.checkIn || kinds.digest;
  });
}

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
    for (const owner of page as Owner[]) {
      // The cursor moves past each owner as it is finished, so a pause mid-page does not
      // skip the rest of that page on the follow-up run.
      if (Date.now() - started > BUDGET_MS) {
        paused = true;
        break;
      }
      afterId = owner.id;
      if (
        isSuspended({
          failedAt: owner.proactiveFailedAt,
          failures: owner.proactiveFailures,
          now,
        })
      ) {
        continue;
      }
      const kinds = dueKinds(owner, now);
      if (!(kinds.morning || kinds.checkIn || kinds.digest)) {
        continue;
      }
      checked += 1;
      let clean = true;
      // One pass after another, so a failure does not start the next run early.
      for (const [due, pass] of [
        [kinds.morning, runDailyCheck],
        [kinds.checkIn, runCheckIn],
        [kinds.digest, runDigest],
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
          clean = false;
          console.error("[proactive] pass failed", {
            errorName: error instanceof Error ? error.name : "UnknownError",
          });
        }
      }
      if (clean && owner.proactiveFailures > 0) {
        await clearOwnerFailures(owner.id);
      } else if (!clean) {
        await recordOwnerFailure(owner.id, now);
      }
    }
    if (paused) {
      break;
    }
  }

  if (paused && (await anyDueAfter(afterId, now))) {
    const origin = dailyCheckOrigin();
    if (origin) {
      await continueDailyCheck(origin);
    }
  }
  return Response.json({ checked, continued: paused, ran });
}

export const POST = verifySignatureAppRouter(handler);
