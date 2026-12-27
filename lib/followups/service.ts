import "server-only";

import { Client } from "@upstash/qstash";
import { and, eq, lt, or, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { interactionFollowup, meeting, voiceCall } from "@/lib/db/schema";
import {
  notifyFollowupSummary,
  ownerSummaryText,
  runFollowupStep,
} from "@/lib/followups/execute";
import { planInteractionFollowup } from "@/lib/followups/extract";
import {
  DEFER_SECONDS,
  LEASE_MS,
  MAX_DEFERRALS,
  transcriptSettling,
  unconfirmedSteps,
} from "@/lib/followups/lease";
import {
  type FollowupPlan,
  type FollowupStep,
  planSteps,
} from "@/lib/followups/plan";
import {
  callNeedsFollowup,
  FOLLOWUP_DELAY_SECONDS,
  type FollowupSource,
  followupKey,
  meetingNeedsFollowup,
} from "@/lib/followups/rules";
import { notifyOwnerNow } from "@/lib/owner/notify";
import { qstashDeduplicationId } from "@/lib/qstash/ids";
import { qstashCallbackOrigin } from "@/lib/qstash/origin";

// A follow-up that keeps failing is marked failed after this many tries, so a broken
// job cannot retry forever.
export const MAX_FOLLOWUP_ATTEMPTS = 5;

let qstash: Client | undefined;

function getQStash() {
  if (!process.env.QSTASH_TOKEN) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
  qstash ??= new Client({ token: process.env.QSTASH_TOKEN });
  return qstash;
}

// Publishes one delayed run of the worker. The dedup id keeps one key from being
// published twice inside the same window.
async function publishFollowup(input: {
  delaySeconds: number;
  dedupId: string;
  key: string;
}): Promise<void> {
  const origin = qstashCallbackOrigin();
  if (!(origin && process.env.QSTASH_TOKEN)) {
    throw new Error("Follow-up scheduling is not configured.");
  }
  await getQStash().publishJSON({
    body: { key: input.key },
    deduplicationId: qstashDeduplicationId(input.dedupId),
    delay: input.delaySeconds,
    retries: 5,
    retryDelay: "pow(2, retried) * 1000",
    url: `${origin}/api/agent/followup`,
  });
}

// Queues the follow-up for one finished interaction. It is queued at most once: a
// second trigger for the same meeting or call does nothing, unless the first attempt
// failed to schedule, in which case it is queued again.
export async function queueInteractionFollowup(
  userId: string,
  source: FollowupSource
): Promise<boolean> {
  const key = followupKey(source);
  const queued = await db
    .insert(interactionFollowup)
    .values({ key, status: "queued", userId })
    .onConflictDoUpdate({
      set: { error: null, status: "queued", updatedAt: new Date() },
      setWhere: eq(interactionFollowup.status, "failed"),
      target: interactionFollowup.key,
    })
    .returning({ key: interactionFollowup.key });
  if (queued.length === 0) {
    return false;
  }
  try {
    await publishFollowup({
      dedupId: key,
      delaySeconds: FOLLOWUP_DELAY_SECONDS,
      key,
    });
    return true;
  } catch (error) {
    console.error("[followup] could not schedule", {
      errorName: error instanceof Error ? error.name : "UnknownError",
      key,
    });
    await finishFollowup(key, "failed", "Could not schedule the follow-up.");
    return false;
  }
}

// Claims a follow-up for this run. A queued one can be claimed. So can a running one
// whose lease has expired, which means its worker died. Returns null otherwise, so a
// duplicate delivery does nothing.
export async function claimInteractionFollowup(key: string) {
  const cutoff = new Date(Date.now() - LEASE_MS);
  const [row] = await db
    .update(interactionFollowup)
    .set({
      attempts: sql`${interactionFollowup.attempts} + 1`,
      status: "running",
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(interactionFollowup.key, key),
        or(
          eq(interactionFollowup.status, "queued"),
          and(
            eq(interactionFollowup.status, "running"),
            lt(interactionFollowup.updatedAt, cutoff)
          )
        )
      )
    )
    .returning();
  return row ?? null;
}

// Reads the interaction: whether it is still due a follow-up, and when its transcript
// last changed. An interaction that changed since it was queued is not followed up.
async function readInteractionState(
  userId: string,
  source: FollowupSource
): Promise<{ due: boolean; lastChangedAt: Date | null }> {
  if (source.kind === "meeting") {
    const [row] = await db
      .select({
        status: meeting.status,
        transcript: meeting.transcript,
        updatedAt: meeting.updatedAt,
      })
      .from(meeting)
      .where(and(eq(meeting.id, source.id), eq(meeting.userId, userId)))
      .limit(1);
    if (!row) {
      return { due: false, lastChangedAt: null };
    }
    const transcriptLines = Array.isArray(row.transcript)
      ? row.transcript.length
      : 0;
    return {
      due: meetingNeedsFollowup({ status: row.status, transcriptLines }),
      lastChangedAt: row.updatedAt,
    };
  }

  const [row] = await db
    .select({
      durationSeconds: voiceCall.durationSeconds,
      status: voiceCall.status,
    })
    .from(voiceCall)
    .where(and(eq(voiceCall.id, source.id), eq(voiceCall.userId, userId)))
    .limit(1);
  if (!row) {
    return { due: false, lastChangedAt: null };
  }
  return {
    due: callNeedsFollowup({
      durationSeconds: row.durationSeconds ?? 0,
      status: row.status,
    }),
    lastChangedAt: null,
  };
}

// Runs one queued follow-up. Three rules keep it safe to retry:
// 1. The plan is made once and saved. A retry uses the same plan.
// 2. A step is recorded as started before it runs and as finished after. A step found
//    started but not finished was interrupted, so it is not run again. The owner is
//    asked to check it instead. Tasks are safe to run again (they have an idempotency
//    key), so they are the exception.
// 3. A meeting whose transcript is still changing is deferred, not planned.
export async function runInteractionFollowup(
  key: string
): Promise<"done" | "deferred" | "skipped"> {
  const row = await claimInteractionFollowup(key);
  if (!row) {
    return "skipped";
  }
  const source = parseKey(key);
  if (!source) {
    await finishFollowup(key, "failed", "Unknown follow-up.");
    return "skipped";
  }
  try {
    const state = await readInteractionState(row.userId, source);
    if (!state.due) {
      await finishFollowup(
        key,
        "done",
        "The meeting or call is no longer due."
      );
      return "done";
    }

    // Wait for a transcript that is still arriving, up to a limit.
    if (
      source.kind === "meeting" &&
      state.lastChangedAt &&
      transcriptSettling(state.lastChangedAt, new Date()) &&
      row.deferrals < MAX_DEFERRALS
    ) {
      const deferrals = row.deferrals + 1;
      await db
        .update(interactionFollowup)
        .set({
          attempts: row.attempts - 1,
          deferrals,
          status: "queued",
          updatedAt: new Date(),
        })
        .where(eq(interactionFollowup.key, key));
      await publishFollowup({
        dedupId: qstashDeduplicationId(key, "defer", deferrals),
        delaySeconds: DEFER_SECONDS,
        key,
      });
      return "deferred";
    }

    let plan = (row.plan as FollowupPlan | null) ?? null;
    if (!plan) {
      plan = await planInteractionFollowup(row.userId, source);
      if (!plan) {
        await finishFollowup(key, "done", "Nothing to follow up on.");
        return "done";
      }
      await db
        .update(interactionFollowup)
        .set({ plan, updatedAt: new Date() })
        .where(eq(interactionFollowup.key, key));
    }

    const steps = planSteps(plan);
    const completed = new Set<number>(row.completedSteps);
    const started = new Set<number>(row.startedSteps);
    const unconfirmed = new Set<number>(
      unconfirmedSteps([...started], [...completed]).filter(
        (index) => steps[index]?.type !== "task"
      )
    );

    const progress = { completed, started };
    for (const step of steps) {
      if (completed.has(step.index) || unconfirmed.has(step.index)) {
        continue;
      }
      // biome-ignore lint/performance/noAwaitInLoops: steps must run one at a time, each saved before the next begins
      await runAndRecord(key, row.userId, step, progress);
    }

    const summaryIndex = steps.length;
    if (!completed.has(summaryIndex)) {
      const unconfirmedTitles = [...unconfirmed].map((index) =>
        titleOf(steps[index])
      );
      const counts = {
        approvals: steps.filter((step) => step.type === "approval").length,
        calendar: steps.filter((step) => step.type === "calendar").length,
        missions: steps.filter(
          (step) => step.type === "mission" || step.type === "quick"
        ).length,
        tasks: steps.filter((step) => step.type === "task").length,
      };
      const delivery = await notifyFollowupSummary(
        row.userId,
        ownerSummaryText({
          counts,
          summary: plan.summary,
          unconfirmed: unconfirmedTitles,
        })
      );
      if (delivery.delivered === "none") {
        // Not delivered, so it is not marked done: the retry sends it again.
        throw new Error("The owner summary was not delivered yet.");
      }
      completed.add(summaryIndex);
      await saveSteps(key, { completed: [...completed] });
    }

    await finishFollowup(
      key,
      "done",
      unconfirmed.size > 0
        ? `Could not confirm ${unconfirmed.size} step(s) from an earlier run. Please check them.`
        : null
    );
    return "done";
  } catch (error) {
    const exhausted = row.attempts >= MAX_FOLLOWUP_ATTEMPTS;
    if (exhausted) {
      // Tell the owner straight away, with the reason, rather than leaving it in the list.
      await notifyOwnerNow({
        text: `A follow-up stopped after ${MAX_FOLLOWUP_ATTEMPTS} attempts: ${error instanceof Error ? error.message : "unknown error"}. Open Follow-ups to see which steps are left.`,
        userId: row.userId,
      }).catch((notifyError: unknown) =>
        console.error("[followup] could not tell the owner", notifyError)
      );
    }
    await finishFollowup(
      key,
      exhausted ? "failed" : "queued",
      error instanceof Error ? error.message : "Follow-up failed."
    );
    throw error;
  }
}

// Runs one step, recording it as started before and finished after. A crash in
// between leaves it started but unfinished, which the next attempt reports instead
// of running again.
async function runAndRecord(
  key: string,
  userId: string,
  step: FollowupStep,
  progress: { completed: Set<number>; started: Set<number> }
): Promise<void> {
  progress.started.add(step.index);
  await saveSteps(key, { started: [...progress.started] });
  await runFollowupStep(userId, key, step);
  progress.completed.add(step.index);
  await saveSteps(key, { completed: [...progress.completed] });
}

function titleOf(step: FollowupStep | undefined): string {
  if (!step) {
    return "an earlier step";
  }
  return step.type === "approval" ? step.summary : step.title;
}

function parseKey(key: string): FollowupSource | null {
  const [kind, id] = key.split(":");
  if ((kind === "meeting" || kind === "call") && id) {
    return { id, kind };
  }
  return null;
}

async function saveSteps(
  key: string,
  progress: { completed?: number[]; started?: number[] }
) {
  await db
    .update(interactionFollowup)
    .set({
      ...(progress.completed ? { completedSteps: progress.completed } : {}),
      ...(progress.started ? { startedSteps: progress.started } : {}),
      updatedAt: new Date(),
    })
    .where(eq(interactionFollowup.key, key));
}

async function finishFollowup(
  key: string,
  status: "done" | "failed" | "queued",
  error: string | null
) {
  await db
    .update(interactionFollowup)
    .set({ error, status, updatedAt: new Date() })
    .where(eq(interactionFollowup.key, key));
}

// For the webhooks: queues the follow-up, but never throws, so a scheduling problem
// cannot make the webhook that finished the meeting or call fail and retry.
export async function queueFollowupQuietly(
  userId: string,
  source: FollowupSource
): Promise<void> {
  try {
    await queueInteractionFollowup(userId, source);
  } catch (error) {
    console.error("[followup] could not queue", {
      errorName: error instanceof Error ? error.name : "UnknownError",
      key: followupKey(source),
    });
  }
}
