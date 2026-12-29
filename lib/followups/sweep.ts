import "server-only";

import { and, eq, inArray, or, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { interactionFollowup, meeting, voiceCall } from "@/lib/db/schema";
import { finalizeInteraction } from "@/lib/followups/finalize";
import { LEASE_MS } from "@/lib/followups/lease";
import {
  callNeedsFollowup,
  followupKey,
  meetingNeedsFollowup,
  parseFollowupKey,
} from "@/lib/followups/rules";
import {
  queueInteractionFollowup,
  republishFollowup,
} from "@/lib/followups/service";
import {
  followupNeedsSweep,
  interactionNeedsSweep,
} from "@/lib/followups/sweep-rules";
import { backfillMeetingTranscript } from "@/lib/meetings/media";
import { alertOwnerFailure } from "@/lib/recovery/alerts";
import { recordBackgroundFailure } from "@/lib/recovery/failures";

const SWEEP_LIMIT = 50;

// Hourly recovery: ended meetings and calls with no follow-up, failed enqueues,
// stale running jobs, and meetings whose transcript is still missing.
export async function sweepFollowups(now = new Date()): Promise<{
  missingTranscripts: number;
  queuedMissing: number;
  requeued: number;
}> {
  const missingTranscripts = await recoverMissingTranscripts();
  const queuedMissing = await queueMissingFollowups();
  const requeued = await requeueStuckFollowups(now);
  return { missingTranscripts, queuedMissing, requeued };
}

async function recoverMissingTranscripts(): Promise<number> {
  const rows = await db
    .select({
      botId: meeting.botId,
      id: meeting.id,
      status: meeting.status,
      transcript: meeting.transcript,
      userId: meeting.userId,
    })
    .from(meeting)
    .where(inArray(meeting.status, ["done", "fatal"]))
    .limit(SWEEP_LIMIT);
  let recovered = 0;
  for (const row of rows) {
    const lines = Array.isArray(row.transcript) ? row.transcript.length : 0;
    if (lines > 0) {
      continue;
    }
    // biome-ignore lint/performance/noAwaitInLoops: each meeting is recovered in turn
    const filled = await backfillMeetingTranscript(row.id, row.botId);
    if (filled && filled.length > 0) {
      recovered += 1;
      await finalizeInteraction(row.userId, { id: row.id, kind: "meeting" });
    }
  }
  return recovered;
}

async function queueMissingFollowups(): Promise<number> {
  const meetings = await db
    .select({
      id: meeting.id,
      status: meeting.status,
      transcript: meeting.transcript,
      userId: meeting.userId,
    })
    .from(meeting)
    .where(inArray(meeting.status, ["done", "fatal"]))
    .limit(SWEEP_LIMIT);
  const calls = await db
    .select({
      durationSeconds: voiceCall.durationSeconds,
      id: voiceCall.id,
      status: voiceCall.status,
      userId: voiceCall.userId,
    })
    .from(voiceCall)
    .where(eq(voiceCall.status, "completed"))
    .limit(SWEEP_LIMIT);

  const keys = [
    ...meetings.map((row) => followupKey({ id: row.id, kind: "meeting" })),
    ...calls.map((row) => followupKey({ id: row.id, kind: "call" })),
  ];
  const existing =
    keys.length === 0
      ? []
      : await db
          .select({ key: interactionFollowup.key })
          .from(interactionFollowup)
          .where(inArray(interactionFollowup.key, keys));
  const have = new Set(existing.map((row) => row.key));

  let queued = 0;
  for (const row of meetings) {
    const key = followupKey({ id: row.id, kind: "meeting" });
    const due = meetingNeedsFollowup({
      status: row.status,
      transcriptLines: Array.isArray(row.transcript)
        ? row.transcript.length
        : 0,
    });
    if (interactionNeedsSweep({ due, hasFollowup: have.has(key), key })) {
      // biome-ignore lint/performance/noAwaitInLoops: each missing follow-up is queued once
      await finalizeInteraction(row.userId, { id: row.id, kind: "meeting" });
      queued += 1;
    }
  }
  for (const row of calls) {
    const key = followupKey({ id: row.id, kind: "call" });
    const due = callNeedsFollowup({
      durationSeconds: row.durationSeconds ?? 0,
      status: row.status,
    });
    if (interactionNeedsSweep({ due, hasFollowup: have.has(key), key })) {
      // biome-ignore lint/performance/noAwaitInLoops: each missing follow-up is queued once
      await finalizeInteraction(row.userId, { id: row.id, kind: "call" });
      queued += 1;
    }
  }
  return queued;
}

async function requeueStuckFollowups(now: Date): Promise<number> {
  const cutoff = new Date(now.getTime() - LEASE_MS);
  const rows = await db
    .select()
    .from(interactionFollowup)
    .where(
      or(
        eq(interactionFollowup.status, "failed"),
        and(
          eq(interactionFollowup.status, "queued"),
          sql`${interactionFollowup.updatedAt} <= ${cutoff}`
        ),
        and(
          eq(interactionFollowup.status, "running"),
          sql`${interactionFollowup.updatedAt} <= ${cutoff}`
        )
      )
    )
    .limit(SWEEP_LIMIT);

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
