import { cleanupStaleGuests } from "@/lib/account/stale-guests";
import {
  clearOwnerFailures,
  recordOwnerFailure,
} from "@/lib/agent-runs/failures";
import {
  dueKinds,
  isSuspended,
  type OwnerSchedule,
} from "@/lib/agent-runs/owner-due";
import { ownersToReview } from "@/lib/agent-runs/owners";
import {
  continueDailyCheck,
  dailyCheckCallbackOrigin,
} from "@/lib/agent-runs/schedule";
import { verifyQStashAppRouter } from "@/lib/qstash/verify";
import { alertOwnerFailure } from "@/lib/recovery/alerts";

// Called hourly by QStash. QStash signs each request; verifyQStashAppRouter rejects
// anything else. Each owner gets up to three passes, chosen by code checks before any
// model call: the daily review, a timed check-in, and a digest. Everything starts off.
// Idle ticks only query who is due. The runner, skills, and model load only when a
// check-in actually starts. The QStash schedule is registered on startup, not here.
export const maxDuration = 300;
const BUDGET_MS = 240_000;

type Owner = OwnerSchedule & {
  id: string;
  proactiveFailedAt: Date | null;
  proactiveFailures: number;
};

type RunCheckIn = (userId: string, now?: Date) => Promise<boolean>;

// Whether any owner after this point is still due, so a follow-up run is only scheduled
// when there is work for it.
async function anyDueAfter(
  afterId: string | undefined,
  now: Date
): Promise<boolean> {
  const next = await ownersToReview(afterId, now);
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
    return kinds.checkIn;
  });
}

async function handler(): Promise<Response> {
  const started = Date.now();
  const now = new Date();
  try {
    const guests = await cleanupStaleGuests(now);
    if (guests.ran) {
      console.info("[guest-cleanup] finished", guests);
    }
  } catch (error) {
    console.error(
      "[guest-cleanup] failed",
      error instanceof Error ? error.message : error
    );
  }
  let afterId: string | undefined;
  let checked = 0;
  let ran = 0;
  let paused = false;
  let runCheckIn: RunCheckIn | undefined;

  while (!paused) {
    // biome-ignore lint/performance/noAwaitInLoops: pages are walked in order
    const page = await ownersToReview(afterId, now);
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
      if (!dueKinds(owner, now).checkIn) {
        continue;
      }
      checked += 1;
      let clean = true;
      try {
        if (!runCheckIn) {
          // biome-ignore lint/performance/noAwaitInLoops: load the runner once, on first due owner
          ({ runCheckIn } = await import("@/lib/agent-runs/daily-check"));
        }
        if (await runCheckIn(owner.id, now)) {
          ran += 1;
        }
      } catch (error) {
        clean = false;
        // Drizzle wraps driver errors: the Postgres code lives on `error.cause`.
        // Log truncated names and messages only; never the payload or secrets.
        const cause =
          error instanceof Error && error.cause instanceof Error
            ? error.cause
            : undefined;
        let errorCode: string | undefined;
        if (
          error instanceof Error &&
          "code" in error &&
          typeof error.code === "string"
        ) {
          errorCode = error.code;
        }
        if (
          errorCode === undefined &&
          cause &&
          "code" in cause &&
          typeof cause.code === "string"
        ) {
          errorCode = cause.code;
        }
        const errorDetails =
          error instanceof Error
            ? {
                causeMessage: cause?.message.slice(0, 300),
                causeName: cause?.name,
                errorCode,
                errorMessage: error.message.slice(0, 300),
                errorName: error.name,
              }
            : {
                errorMessage: String(error).slice(0, 300),
                errorName: "UnknownError",
              };
        console.error("[proactive] pass failed", errorDetails);
      }
      if (clean && owner.proactiveFailures > 0) {
        await clearOwnerFailures(owner.id);
      } else if (!clean) {
        await recordOwnerFailure(owner.id, now);
        await alertOwnerFailure({
          critical: false,
          source: "daily-check",
          text: "The daily check failed and will try again later.",
          userId: owner.id,
        }).catch(() => undefined);
      }
    }
    if (paused) {
      break;
    }
  }

  if (paused && (await anyDueAfter(afterId, now))) {
    const origin = dailyCheckCallbackOrigin();
    if (origin) {
      await continueDailyCheck(origin);
    }
  }
  return Response.json({ checked, continued: paused, ran });
}

export const POST = verifyQStashAppRouter(handler);
