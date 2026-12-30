import "server-only";

import { and, asc, eq, gt, inArray, lt, lte, or, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  agentTimer,
  interactionCommitment,
  interactionFollowup,
  meeting,
  voiceCall,
} from "@/lib/db/schema";
import { scheduleCommitmentChecks } from "@/lib/followups/chase";
import { sweepFollowupApprovals } from "@/lib/followups/expiry";
import { finalizeInteraction } from "@/lib/followups/finalize";
import { LEASE_MS } from "@/lib/followups/lease";
import { refreshFollowupLoop } from "@/lib/followups/loop";
import { writeInteractionMemory } from "@/lib/followups/memory-note";
import { followupPlanSchema } from "@/lib/followups/plan";
import {
  callHasConversation,
  conversationCount,
  followupKey,
  meetingHasEnded,
  meetingNeedsFollowup,
  NO_CONVERSATION_REASON,
  parseFollowupKey,
} from "@/lib/followups/rules";
import {
  MAX_FOLLOWUP_ATTEMPTS,
  queueInteractionFollowup,
  republishFollowup,
} from "@/lib/followups/service";
import {
  followupNeedsSweep,
  interactionNeedsSweep,
  SWEEP_PAGE_SIZE,
  sweepLookbackStart,
} from "@/lib/followups/sweep-rules";
import { backfillMeetingTranscript } from "@/lib/meetings/media";
import { alertOwnerFailure } from "@/lib/recovery/alerts";
import { recordBackgroundFailure } from "@/lib/recovery/failures";

// Hourly recovery: ended meetings and calls with no follow-up, failed enqueues,
// stale running jobs, and meetings whose transcript is still missing.
export async function sweepFollowups(now = new Date()): Promise<{
  missingTranscripts: number;
  queuedMissing: number;
  requeued: number;
  rescheduledChecks: number;
}> {
  const missingTranscripts = await recoverMissingTranscripts(now);
  const queuedMissing = await queueMissingFollowups(now);
  const requeued = await requeueStuckFollowups(now);
  const rescheduledChecks = await recoverMissingChaseChecks(now);
  await sweepFollowupApprovals(now);
  return { missingTranscripts, queuedMissing, requeued, rescheduledChecks };
}

async function recoverMissingChaseChecks(now: Date): Promise<number> {
  const lookback = sweepLookbackStart(now);
  const open = await db
    .select({
      followupKey: interactionCommitment.followupKey,
      key: interactionCommitment.key,
      userId: interactionCommitment.userId,
    })
    .from(interactionCommitment)
    .innerJoin(
      interactionFollowup,
      eq(interactionFollowup.key, interactionCommitment.followupKey)
    )
    .where(
      and(
        eq(interactionCommitment.status, "open"),
        eq(interactionFollowup.status, "done"),
        gt(interactionFollowup.updatedAt, lookback)
      )
    )
    .limit(SWEEP_PAGE_SIZE);
  const missing = new Map<string, { followupKey: string; userId: string }>();
  for (const row of open) {
    // biome-ignore lint/performance/noAwaitInLoops: each open commitment is checked for a live chase timer
    const timers = await db
      .select({
        payload: agentTimer.payload,
        status: agentTimer.status,
      })
      .from(agentTimer)
      .where(
        and(eq(agentTimer.userId, row.userId), eq(agentTimer.kind, "followup"))
      );
    const live = timers.some(
      (timer) =>
        (timer.status === "scheduled" ||
          timer.status === "scheduling" ||
          timer.status === "firing") &&
        timer.payload.includes(row.key)
    );
    if (!live) {
      missing.set(row.followupKey, {
        followupKey: row.followupKey,
        userId: row.userId,
      });
      await db
        .update(agentTimer)
        .set({
          idempotencyKey: sql`${agentTimer.idempotencyKey} || ':spent:' || ${agentTimer.id}::text`,
          updatedAt: now,
        })
        .where(
          and(
            eq(agentTimer.userId, row.userId),
            eq(agentTimer.kind, "followup"),
            sql`${agentTimer.payload} LIKE ${`%${row.key}%`}`,
            inArray(agentTimer.status, ["done", "failed", "cancelled"])
          )
        );
    }
  }
  let recovered = 0;
  for (const row of missing.values()) {
    try {
      // biome-ignore lint/performance/noAwaitInLoops: each recovered follow-up is restored in turn
      const [followup] = await db
        .select({
          memoryNoteWrittenAt: interactionFollowup.memoryNoteWrittenAt,
          plan: interactionFollowup.plan,
        })
        .from(interactionFollowup)
        .where(eq(interactionFollowup.key, row.followupKey))
        .limit(1);
      if (followup && !followup.memoryNoteWrittenAt) {
        const plan = followupPlanSchema.safeParse(followup.plan);
        await writeInteractionMemory({
          followupKey: row.followupKey,
          plan: plan.success ? plan.data : null,
          userId: row.userId,
        });
      }
      await scheduleCommitmentChecks({
        followupKey: row.followupKey,
        now,
        userId: row.userId,
      });
      await refreshFollowupLoop(row.userId, row.followupKey);
      await db
        .update(interactionFollowup)
        .set({ error: null, updatedAt: now })
        .where(eq(interactionFollowup.key, row.followupKey));
      recovered += 1;
    } catch (error) {
      await recordBackgroundFailure({
        attempts: 1,
        error:
          error instanceof Error
            ? error.message
            : "Could not reschedule commitment checks.",
        source: "followup",
        sourceId: row.followupKey,
        userId: row.userId,
      }).catch(() => undefined);
    }
  }
  return recovered;
}

async function recoverMissingTranscripts(now: Date): Promise<number> {
  const lookback = sweepLookbackStart(now);
  const rows = await db
    .select({
      botId: meeting.botId,
      id: meeting.id,
      status: meeting.status,
      transcript: meeting.transcript,
      userId: meeting.userId,
    })
    .from(meeting)
    .where(
      and(
        inArray(meeting.status, ["done", "fatal"]),
        gt(meeting.updatedAt, lookback),
        sql`jsonb_array_length(COALESCE((${meeting.transcript})::jsonb, '[]'::jsonb)) = 0`,
        sql`NOT EXISTS (
          SELECT 1 FROM "InteractionFollowup"
          WHERE "InteractionFollowup"."key" = 'meeting:' || ${meeting.id}::text
            AND "InteractionFollowup"."status" IN ('done', 'failed')
        )`
      )
    )
    .orderBy(
      asc(
        sql`COALESCE((
          SELECT "InteractionFollowup"."lastSweptAt" FROM "InteractionFollowup"
          WHERE "InteractionFollowup"."key" = 'meeting:' || ${meeting.id}::text
        ), ${meeting.updatedAt})`
      )
    )
    .limit(SWEEP_PAGE_SIZE);
  let recovered = 0;
  for (const row of rows) {
    // biome-ignore lint/performance/noAwaitInLoops: each meeting is recovered in turn
    const filled = await backfillMeetingTranscript(row.id, row.botId);
    if (filled && filled.length > 0) {
      recovered += 1;
      await finalizeInteraction(row.userId, { id: row.id, kind: "meeting" });
    } else if (meetingHasEnded(row.status)) {
      await finalizeInteraction(row.userId, { id: row.id, kind: "meeting" });
    }
    // Record the visit without touching updatedAt, so a lost job still looks stuck.
    await db
      .update(interactionFollowup)
      .set({ lastSweptAt: new Date() })
      .where(
        eq(
          interactionFollowup.key,
          followupKey({ id: row.id, kind: "meeting" })
        )
      );
  }
  return recovered;
}

async function queueMissingFollowups(now: Date): Promise<number> {
  const lookback = sweepLookbackStart(now);
  const meetings = await db
    .select({
      chat: meeting.chat,
      id: meeting.id,
      status: meeting.status,
      transcript: meeting.transcript,
      userId: meeting.userId,
    })
    .from(meeting)
    .where(
      and(
        inArray(meeting.status, ["done", "fatal"]),
        gt(meeting.updatedAt, lookback),
        sql`NOT EXISTS (
          SELECT 1 FROM "InteractionFollowup"
          WHERE "InteractionFollowup"."key" = 'meeting:' || ${meeting.id}::text
        )`
      )
    )
    .orderBy(asc(meeting.updatedAt))
    .limit(SWEEP_PAGE_SIZE);
  const calls = await db
    .select({
      durationSeconds: voiceCall.durationSeconds,
      id: voiceCall.id,
      messages: voiceCall.messages,
      status: voiceCall.status,
      transcript: voiceCall.transcript,
      userId: voiceCall.userId,
      voicemail: voiceCall.voicemail,
    })
    .from(voiceCall)
    .where(
      and(
        eq(voiceCall.status, "completed"),
        gt(voiceCall.startedAt, lookback),
        sql`(
          NOT EXISTS (
            SELECT 1 FROM "InteractionFollowup"
            WHERE "InteractionFollowup"."key" = 'call:' || ${voiceCall.id}::text
          )
          OR EXISTS (
            SELECT 1 FROM "InteractionFollowup"
            WHERE "InteractionFollowup"."key" = 'call:' || ${voiceCall.id}::text
              AND "InteractionFollowup"."status" = 'done'
              AND "InteractionFollowup"."error" = ${NO_CONVERSATION_REASON}
              AND (
                COALESCE(${voiceCall.durationSeconds}, 0) > 0
                OR jsonb_array_length(COALESCE((${voiceCall.transcript})::jsonb, '[]'::jsonb)) > 0
                OR jsonb_array_length(COALESCE((${voiceCall.messages})::jsonb, '[]'::jsonb)) > 0
              )
          )
        )`
      )
    )
    .orderBy(asc(voiceCall.startedAt))
    .limit(SWEEP_PAGE_SIZE);

  let queued = 0;
  for (const row of meetings) {
    const key = followupKey({ id: row.id, kind: "meeting" });
    const due =
      meetingNeedsFollowup({
        chatLines: conversationCount(row.chat),
        status: row.status,
        transcriptLines: Array.isArray(row.transcript)
          ? row.transcript.length
          : 0,
      }) || meetingHasEnded(row.status);
    if (interactionNeedsSweep({ due, hasFollowup: false, key })) {
      // biome-ignore lint/performance/noAwaitInLoops: each missing follow-up is queued once
      await finalizeInteraction(row.userId, { id: row.id, kind: "meeting" });
      queued += 1;
    }
  }
  for (const row of calls) {
    const key = followupKey({ id: row.id, kind: "call" });
    const due =
      !row.voicemail &&
      (row.status === "completed" ||
        callHasConversation({
          durationSeconds: row.durationSeconds ?? 0,
          messageCount: conversationCount(row.messages),
          status: row.status,
          transcript: row.transcript,
          voicemail: row.voicemail,
        }));
    if (interactionNeedsSweep({ due, hasFollowup: false, key })) {
      // biome-ignore lint/performance/noAwaitInLoops: each missing follow-up is queued once
      await finalizeInteraction(row.userId, { id: row.id, kind: "call" });
      queued += 1;
    }
  }
  return queued;
}

async function requeueStuckFollowups(now: Date): Promise<number> {
  const cutoff = new Date(now.getTime() - LEASE_MS);
  const lookback = sweepLookbackStart(now);
  const rows = await db
    .select()
    .from(interactionFollowup)
    .where(
      and(
        gt(interactionFollowup.updatedAt, lookback),
        or(
          and(
            eq(interactionFollowup.status, "failed"),
            lt(interactionFollowup.attempts, MAX_FOLLOWUP_ATTEMPTS)
          ),
          and(
            eq(interactionFollowup.status, "queued"),
            lte(interactionFollowup.updatedAt, cutoff)
          ),
          and(
            eq(interactionFollowup.status, "running"),
            lte(interactionFollowup.updatedAt, cutoff)
          )
        )
      )
    )
    .orderBy(asc(interactionFollowup.updatedAt))
    .limit(SWEEP_PAGE_SIZE);

  let requeued = 0;
  for (const row of rows) {
    if (!followupNeedsSweep(row, now)) {
      continue;
    }
    const source = parseFollowupKey(row.key);
    if (!source) {
      continue;
    }
    try {
      if (row.status === "failed") {
        // biome-ignore lint/performance/noAwaitInLoops: each stuck row is reset in turn
        const queued = await queueInteractionFollowup(row.userId, source);
        if (queued) {
          requeued += 1;
        }
        continue;
      }
      await db
        .update(interactionFollowup)
        .set({ status: "queued", updatedAt: new Date() })
        .where(eq(interactionFollowup.key, row.key));
      await republishFollowup(row.key);
      requeued += 1;
    } catch (error) {
      await recordBackgroundFailure({
        attempts: row.attempts,
        error:
          error instanceof Error
            ? error.message
            : "Could not requeue follow-up.",
        source: "followup",
        sourceId: row.key,
        userId: row.userId,
      }).catch(() => undefined);
      await alertOwnerFailure({
        critical: false,
        source: "followup",
        text: `A follow-up could not be recovered: ${row.key}. Open Follow-ups to retry.`,
        userId: row.userId,
      }).catch(() => undefined);
    }
  }
  return requeued;
}
