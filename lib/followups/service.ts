import "server-only";

import { Client } from "@upstash/qstash";
import { and, eq, lt, or, sql } from "drizzle-orm";
import { appUrl } from "@/lib/auth/app-url";
import { db } from "@/lib/db/queries";
import { interactionFollowup, meeting, voiceCall } from "@/lib/db/schema";
import { scheduleCommitmentChecks } from "@/lib/followups/chase";
import { saveCommitments } from "@/lib/followups/commitments";
import {
  digestFromPlan,
  followupDigestPath,
  followupDigestText,
} from "@/lib/followups/digest";
import {
  notifyFollowupSummary,
  runFollowupStep,
} from "@/lib/followups/execute";
import {
  planInteractionFollowup,
  planSkipReason,
} from "@/lib/followups/extract";
import {
  DEFER_SECONDS,
  LEASE_MS,
  MAX_DEFERRALS,
  transcriptSettling,
  unconfirmedSteps,
} from "@/lib/followups/lease";
import { refreshFollowupLoop } from "@/lib/followups/loop";
import { writeInteractionMemory } from "@/lib/followups/memory-note";
import {
  assignCommitmentKeys,
  type FollowupPlan,
  type FollowupStep,
  followupPlanSchema,
  planSteps,
} from "@/lib/followups/plan";
import { prepareInteractionRecap } from "@/lib/followups/recap";
import {
  callHasConversation,
  conversationCount,
  EMPTY_TRANSCRIPT_WAIT_MS,
  FOLLOWUP_DELAY_SECONDS,
  type FollowupSource,
  followupKey,
  MAX_FOLLOWUP_ATTEMPTS,
  meetingHasConversationContent,
  meetingHasEnded,
  meetingNeedsFollowup,
  NO_CONVERSATION_REASON,
  NO_TRANSCRIPT_REASON,
  parseFollowupKey,
  WAITING_TRANSCRIPT_REASON,
} from "@/lib/followups/rules";
import { qstashDeduplicationId } from "@/lib/qstash/ids";
import { qstashCallbackOrigin } from "@/lib/qstash/origin";
import { alertOwnerFailure } from "@/lib/recovery/alerts";
import { recordBackgroundFailure } from "@/lib/recovery/failures";

export { MAX_FOLLOWUP_ATTEMPTS } from "@/lib/followups/rules";
export const DIGEST_DEFER_SECONDS = 600;

const SKIP_REASON_TEXT = {
  empty_content:
    "There was no transcript, call messages, or meeting chat to follow up on.",
  missing: "The meeting or call could not be found.",
  not_entitled: "This plan does not include follow-ups.",
} as const;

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

async function recordEnqueueFailure(
  userId: string,
  key: string,
  error: unknown
) {
  const message =
    error instanceof Error
      ? error.message
      : "Could not schedule the follow-up.";
  await finishFollowup(key, "failed", "Could not schedule the follow-up.");
  await recordBackgroundFailure({
    attempts: 1,
    error: message,
    source: "followup",
    sourceId: key,
    userId,
  }).catch(() => undefined);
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
      setWhere: or(
        eq(interactionFollowup.status, "failed"),
        and(
          eq(interactionFollowup.status, "done"),
          eq(interactionFollowup.error, NO_CONVERSATION_REASON)
        )
      ),
      target: interactionFollowup.key,
    })
    .returning({ key: interactionFollowup.key });
  if (queued.length === 0) {
    const [existing] = await db
      .select({
        error: interactionFollowup.error,
        status: interactionFollowup.status,
      })
      .from(interactionFollowup)
      .where(eq(interactionFollowup.key, key))
      .limit(1);
    if (
      existing?.status === "queued" &&
      existing.error === WAITING_TRANSCRIPT_REASON
    ) {
      await db
        .update(interactionFollowup)
        .set({ error: null, updatedAt: new Date() })
        .where(eq(interactionFollowup.key, key));
    } else {
      return false;
    }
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
    await recordEnqueueFailure(userId, key, error);
    return false;
  }
}

export async function retryInteractionFollowup(
  userId: string,
  key: string
): Promise<boolean> {
  const source = parseFollowupKey(key);
  if (!source) {
    return false;
  }
  const [row] = await db
    .select()
    .from(interactionFollowup)
    .where(
      and(
        eq(interactionFollowup.key, key),
        eq(interactionFollowup.userId, userId)
      )
    )
    .limit(1);
  if (row?.status !== "failed") {
    return false;
  }
  await db
    .update(interactionFollowup)
    .set({
      attempts: 0,
      error: null,
      status: "queued",
      updatedAt: new Date(),
    })
    .where(eq(interactionFollowup.key, key));
  try {
    await publishFollowup({
      dedupId: qstashDeduplicationId(key, "retry", Date.now()),
      delaySeconds: 1,
      key,
    });
    return true;
  } catch (error) {
    await recordEnqueueFailure(userId, key, error);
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

async function interactionLabel(
  userId: string,
  source: FollowupSource
): Promise<string> {
  if (source.kind === "meeting") {
    const [row] = await db
      .select({ purpose: meeting.purpose })
      .from(meeting)
      .where(and(eq(meeting.id, source.id), eq(meeting.userId, userId)))
      .limit(1);
    return row?.purpose ? `Meeting · ${row.purpose}` : "Meeting";
  }
  const [row] = await db
    .select({
      direction: voiceCall.direction,
      purpose: voiceCall.purpose,
    })
    .from(voiceCall)
    .where(and(eq(voiceCall.id, source.id), eq(voiceCall.userId, userId)))
    .limit(1);
  const way = row?.direction === "inbound" ? "Inbound call" : "Outbound call";
  return row?.purpose ? `${way} · ${row.purpose}` : way;
}

// Reads the interaction: whether it is still due a follow-up, and when its transcript
// last changed. An interaction that changed since it was queued is not followed up.
async function readInteractionState(
  userId: string,
  source: FollowupSource
): Promise<{
  due: boolean;
  endedAt: Date | null;
  chatLines: number;
  lastChangedAt: Date | null;
  purpose: string | null;
  status: string;
  transcriptLines: number;
}> {
  if (source.kind === "meeting") {
    const [row] = await db
      .select({
        chat: meeting.chat,
        endedAt: meeting.endedAt,
        purpose: meeting.purpose,
        status: meeting.status,
        transcript: meeting.transcript,
        updatedAt: meeting.updatedAt,
      })
      .from(meeting)
      .where(and(eq(meeting.id, source.id), eq(meeting.userId, userId)))
      .limit(1);
    if (!row) {
      return {
        chatLines: 0,
        due: false,
        endedAt: null,
        lastChangedAt: null,
        purpose: null,
        status: "",
        transcriptLines: 0,
      };
    }
    const transcriptLines = Array.isArray(row.transcript)
      ? row.transcript.length
      : 0;
    const chatLines = conversationCount(row.chat);
    return {
      chatLines,
      due: meetingNeedsFollowup({
        chatLines,
        status: row.status,
        transcriptLines,
      }),
      endedAt: row.endedAt,
      lastChangedAt: row.updatedAt,
      purpose: row.purpose,
      status: row.status,
      transcriptLines,
    };
  }

  const [row] = await db
    .select({
      durationSeconds: voiceCall.durationSeconds,
      endedAt: voiceCall.endedAt,
      messages: voiceCall.messages,
      purpose: voiceCall.purpose,
      status: voiceCall.status,
      transcript: voiceCall.transcript,
      voicemail: voiceCall.voicemail,
    })
    .from(voiceCall)
    .where(and(eq(voiceCall.id, source.id), eq(voiceCall.userId, userId)))
    .limit(1);
  if (!row) {
    return {
      chatLines: 0,
      due: false,
      endedAt: null,
      lastChangedAt: null,
      purpose: null,
      status: "",
      transcriptLines: 0,
    };
  }
  return {
    chatLines: 0,
    due: callHasConversation({
      durationSeconds: row.durationSeconds ?? 0,
      messageCount: conversationCount(row.messages),
      status: row.status,
      transcript: row.transcript,
      voicemail: row.voicemail,
    }),
    endedAt: row.endedAt,
    lastChangedAt: null,
    purpose: row.purpose,
    status: row.status,
    transcriptLines: row.transcript.length,
  };
}

function parsePlan(value: unknown): FollowupPlan | null {
  if (!value) {
    return null;
  }
  const parsed = followupPlanSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

// Runs one queued follow-up. Three rules keep it safe to retry:
// 1. The plan is made once and saved. A retry uses the same plan.
// 2. A step is recorded as started before it runs and as finished after. A step that
//    throws is unmarked so the retry can run it again. A crash mid-step stays started
//    but unfinished, and the owner is asked to check it. Tasks are safe to run again.
// 3. A meeting whose transcript is still changing is deferred, not planned.
export async function runInteractionFollowup(
  key: string
): Promise<"done" | "deferred" | "skipped"> {
  const row = await claimInteractionFollowup(key);
  if (!row) {
    return "skipped";
  }
  const source = parseFollowupKey(key);
  if (!source) {
    await finishFollowup(key, "failed", "Unknown follow-up.");
    return "skipped";
  }
  try {
    const state = await readInteractionState(row.userId, source);
    if (
      source.kind === "meeting" &&
      meetingHasEnded(state.status) &&
      !meetingHasConversationContent({
        chatLines: state.chatLines,
        transcriptLines: state.transcriptLines,
      })
    ) {
      const waited =
        Date.now() - (state.endedAt ?? row.createdAt).getTime() >=
        EMPTY_TRANSCRIPT_WAIT_MS;
      if (!waited) {
        await db
          .update(interactionFollowup)
          .set({
            attempts: Math.max(0, row.attempts - 1),
            error: WAITING_TRANSCRIPT_REASON,
            status: "queued",
            updatedAt: new Date(),
          })
          .where(eq(interactionFollowup.key, key));
        await publishFollowup({
          dedupId: qstashDeduplicationId(key, "transcript", row.attempts),
          delaySeconds: 3600,
          key,
        });
        return "deferred";
      }
      const deferred = await deliverDigest({
        key,
        row,
        text: followupDigestText({
          commitments: [],
          decisions: [],
          key,
          label: await interactionLabel(row.userId, source),
          link: appUrl(followupDigestPath(key)),
          outcome: null,
          reason: NO_TRANSCRIPT_REASON,
          summary: null,
        }),
      });
      if (deferred) {
        return "deferred";
      }
      await finishFollowup(key, "done", NO_TRANSCRIPT_REASON);
      return "done";
    }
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

    let plan = parsePlan(row.plan);
    if (plan) {
      plan = assignCommitmentKeys(plan, key);
      await db
        .update(interactionFollowup)
        .set({ plan, updatedAt: new Date() })
        .where(eq(interactionFollowup.key, key));
      await saveCommitments({
        commitments: plan.commitments,
        source,
        userId: row.userId,
      });
    } else {
      const skip = await planSkipReason(row.userId, source);
      if (skip) {
        const reason = SKIP_REASON_TEXT[skip];
        const deferred = await deliverDigest({
          key,
          row,
          text: followupDigestText({
            commitments: [],
            decisions: [],
            key,
            label: await interactionLabel(row.userId, source),
            link: appUrl(followupDigestPath(key)),
            outcome: null,
            reason,
            summary: null,
          }),
        });
        if (deferred) {
          return "deferred";
        }
        await finishFollowup(key, "done", reason);
        return "done";
      }
      plan = await planInteractionFollowup(row.userId, source);
      if (!plan) {
        const reason = SKIP_REASON_TEXT.empty_content;
        const deferred = await deliverDigest({
          key,
          row,
          text: followupDigestText({
            commitments: [],
            decisions: [],
            key,
            label: await interactionLabel(row.userId, source),
            link: appUrl(followupDigestPath(key)),
            outcome: null,
            reason,
            summary: null,
          }),
        });
        if (deferred) {
          return "deferred";
        }
        await finishFollowup(key, "done", reason);
        return "done";
      }
      await db
        .update(interactionFollowup)
        .set({
          decisions: plan.decisions,
          outcome: plan.outcome,
          plan,
          updatedAt: new Date(),
        })
        .where(eq(interactionFollowup.key, key));
      plan = assignCommitmentKeys(plan, key);
      await db
        .update(interactionFollowup)
        .set({ plan, updatedAt: new Date() })
        .where(eq(interactionFollowup.key, key));
      await saveCommitments({
        commitments: plan.commitments,
        source,
        userId: row.userId,
      });
    }

    const recap = await prepareInteractionRecap({
      plan,
      source,
      userId: row.userId,
    });

    const steps = planSteps(plan, {
      purpose: state.purpose,
      sourceKey: key,
      summary: plan.summary,
    });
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
      const [approvalRecord] = await db
        .select({
          recapApprovalMode: interactionFollowup.recapApprovalMode,
          recapApprovalReason: interactionFollowup.recapApprovalReason,
          recapApprovedBy: interactionFollowup.recapApprovedBy,
        })
        .from(interactionFollowup)
        .where(eq(interactionFollowup.key, key))
        .limit(1);
      const deferred = await deliverDigest({
        key,
        row,
        text: digestFromPlan({
          key,
          label: await interactionLabel(row.userId, source),
          link: appUrl(followupDigestPath(key)),
          needsVerifiedEmail: recap.needsVerifiedEmail,
          plan,
          recapApprovalMode: approvalRecord?.recapApprovalMode,
          recapApprovalReason: approvalRecord?.recapApprovalReason,
          recapApprovedBy: approvalRecord?.recapApprovedBy,
          recapStatus: recap.recapStatus,
          unresolved: recap.unresolved,
        }),
      });
      if (deferred) {
        return "deferred";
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
    const phase3Errors: string[] = [];
    try {
      await writeInteractionMemory({
        followupKey: key,
        plan,
        userId: row.userId,
      });
    } catch (error) {
      phase3Errors.push(
        error instanceof Error
          ? error.message
          : "Could not write the follow-up memory note."
      );
    }
    try {
      await scheduleCommitmentChecks({
        followupKey: key,
        userId: row.userId,
      });
    } catch (error) {
      phase3Errors.push(
        error instanceof Error
          ? error.message
          : "Could not schedule commitment checks."
      );
    }
    try {
      await refreshFollowupLoop(row.userId, key);
    } catch (error) {
      phase3Errors.push(
        error instanceof Error
          ? error.message
          : "Could not refresh the follow-up loop."
      );
    }
    if (phase3Errors.length > 0) {
      const message = phase3Errors.join(" ").slice(0, 400);
      await db
        .update(interactionFollowup)
        .set({ error: message, updatedAt: new Date() })
        .where(eq(interactionFollowup.key, key));
      await recordBackgroundFailure({
        attempts: row.attempts,
        error: message,
        source: "followup",
        sourceId: key,
        userId: row.userId,
      }).catch(() => undefined);
    }
    return "done";
  } catch (error) {
    const exhausted = row.attempts >= MAX_FOLLOWUP_ATTEMPTS;
    if (exhausted) {
      await recordBackgroundFailure({
        attempts: row.attempts,
        error: error instanceof Error ? error.message : "Follow-up failed.",
        source: "followup",
        sourceId: key,
        userId: row.userId,
      }).catch(() => undefined);
      await alertOwnerFailure({
        critical: true,
        source: "followup",
        text: `A follow-up stopped after ${MAX_FOLLOWUP_ATTEMPTS} attempts: ${error instanceof Error ? error.message : "unknown error"}. Open Follow-ups to retry.`,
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

async function deliverDigest(input: {
  key: string;
  row: { attempts: number; userId: string };
  text: string;
}): Promise<boolean> {
  const delivery = await notifyFollowupSummary(
    input.row.userId,
    input.text,
    input.key
  );
  if (delivery.limited) {
    await deferDigest(input.key, input.row);
    return true;
  }
  if (delivery.duplicate) {
    return false;
  }
  if (delivery.delivered === "none") {
    throw new Error("The owner summary was not delivered yet.");
  }
  return false;
}

async function deferDigest(
  key: string,
  row: { attempts: number }
): Promise<void> {
  await db
    .update(interactionFollowup)
    .set({
      attempts: Math.max(0, row.attempts - 1),
      status: "queued",
      updatedAt: new Date(),
    })
    .where(eq(interactionFollowup.key, key));
  await publishFollowup({
    dedupId: qstashDeduplicationId(key, "digest", Date.now()),
    delaySeconds: DIGEST_DEFER_SECONDS,
    key,
  });
}

// Runs one step, recording it as started before and finished after. A thrown error
// clears the started mark so the next attempt can run the step again. A crash in
// between leaves it started but unfinished.
async function runAndRecord(
  key: string,
  userId: string,
  step: FollowupStep,
  progress: { completed: Set<number>; started: Set<number> }
): Promise<void> {
  progress.started.add(step.index);
  await saveSteps(key, { started: [...progress.started] });
  try {
    await runFollowupStep(userId, key, step);
  } catch (error) {
    progress.started.delete(step.index);
    await saveSteps(key, { started: [...progress.started] });
    throw error;
  }
  progress.completed.add(step.index);
  await saveSteps(key, { completed: [...progress.completed] });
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

// Puts a queued or stale follow-up back on the QStash queue without creating a
// second row. Used by the hourly sweep.
export async function republishFollowup(key: string): Promise<void> {
  await publishFollowup({
    dedupId: qstashDeduplicationId(key, "sweep", Date.now()),
    delaySeconds: 1,
    key,
  });
}

// For the webhooks: queues the follow-up. A scheduling problem is recorded on the
// row and as a background failure, and does not fail the webhook that finished
// the meeting or call.
export async function queueWaitingTranscript(
  userId: string,
  source: FollowupSource
): Promise<void> {
  const key = followupKey(source);
  const inserted = await db
    .insert(interactionFollowup)
    .values({
      error: WAITING_TRANSCRIPT_REASON,
      key,
      status: "queued",
      userId,
    })
    .onConflictDoNothing({ target: interactionFollowup.key })
    .returning({ key: interactionFollowup.key });
  if (inserted.length === 0) {
    return;
  }
  try {
    await publishFollowup({
      dedupId: qstashDeduplicationId(key, "transcript", 0),
      delaySeconds: FOLLOWUP_DELAY_SECONDS,
      key,
    });
  } catch (error) {
    console.error("[followup] could not schedule transcript wait", {
      errorName: error instanceof Error ? error.name : "UnknownError",
      key,
    });
    await db
      .update(interactionFollowup)
      .set({
        error: WAITING_TRANSCRIPT_REASON,
        status: "queued",
        updatedAt: new Date(),
      })
      .where(eq(interactionFollowup.key, key));
    await recordBackgroundFailure({
      attempts: 1,
      error:
        error instanceof Error
          ? error.message
          : "Could not schedule the transcript wait.",
      source: "followup",
      sourceId: key,
      userId,
    }).catch(() => undefined);
  }
}

export async function recordSkippedCall(
  userId: string,
  source: FollowupSource
): Promise<void> {
  await db
    .insert(interactionFollowup)
    .values({
      error: NO_CONVERSATION_REASON,
      key: followupKey(source),
      status: "done",
      userId,
    })
    .onConflictDoNothing({ target: interactionFollowup.key });
}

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
    await recordBackgroundFailure({
      attempts: 1,
      error:
        error instanceof Error
          ? error.message
          : "Could not queue the follow-up.",
      source: "followup",
      sourceId: followupKey(source),
      userId,
    }).catch(() => undefined);
  }
}
