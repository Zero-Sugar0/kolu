import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { interactionFollowup, meeting, voiceCall } from "@/lib/db/schema";
import {
  callNeedsFollowup,
  type FollowupSource,
  followupKey,
  meetingHasEnded,
  meetingNeedsFollowup,
  WAITING_TRANSCRIPT_REASON,
} from "@/lib/followups/rules";
import { queueFollowupQuietly } from "@/lib/followups/service";

// One idempotent closer for every ending path. Whichever signal arrives first
// queues the follow-up; later signals see the same unique key and do nothing.

async function recordWaitingTranscript(
  userId: string,
  source: FollowupSource
): Promise<void> {
  const key = followupKey(source);
  await db
    .insert(interactionFollowup)
    .values({
      error: WAITING_TRANSCRIPT_REASON,
      key,
      status: "queued",
      userId,
    })
    .onConflictDoNothing({ target: interactionFollowup.key });
}

export async function finalizeInteraction(
  userId: string,
  source: FollowupSource
): Promise<boolean> {
  if (source.kind === "meeting") {
    const [row] = await db
      .select({
        status: meeting.status,
        transcript: meeting.transcript,
      })
      .from(meeting)
      .where(and(eq(meeting.id, source.id), eq(meeting.userId, userId)))
      .limit(1);
    if (!row) {
      return false;
    }
    const transcriptLines = Array.isArray(row.transcript)
      ? row.transcript.length
      : 0;
    if (meetingNeedsFollowup({ status: row.status, transcriptLines })) {
      await queueFollowupQuietly(userId, source);
      return true;
    }
    if (meetingHasEnded(row.status) && transcriptLines === 0) {
      await recordWaitingTranscript(userId, source);
      return true;
    }
    return false;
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
    return false;
  }
  if (
    !callNeedsFollowup({
      durationSeconds: row.durationSeconds ?? 0,
      status: row.status,
    })
  ) {
    return false;
  }
  await queueFollowupQuietly(userId, source);
  return true;
}
