import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { meeting, voiceCall } from "@/lib/db/schema";
import {
  callNeedsFollowup,
  type FollowupSource,
  meetingHasEnded,
  meetingNeedsFollowup,
} from "@/lib/followups/rules";
import {
  queueFollowupQuietly,
  queueWaitingTranscript,
  recordSkippedCall,
} from "@/lib/followups/service";

// One idempotent closer for every ending path. Whichever signal arrives first
// queues the follow-up; later signals see the same unique key and do nothing.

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
      await queueWaitingTranscript(userId, source);
      return true;
    }
    return false;
  }

  const [row] = await db
    .select({
      durationSeconds: voiceCall.durationSeconds,
      messages: voiceCall.messages,
      status: voiceCall.status,
      transcript: voiceCall.transcript,
    })
    .from(voiceCall)
    .where(and(eq(voiceCall.id, source.id), eq(voiceCall.userId, userId)))
    .limit(1);
  if (!row) {
    return false;
  }
  if (
    callNeedsFollowup({
      durationSeconds: row.durationSeconds ?? 0,
      messageCount: Array.isArray(row.messages) ? row.messages.length : 0,
      status: row.status,
      transcriptLines: Array.isArray(row.transcript)
        ? row.transcript.length
        : 0,
    })
  ) {
    await queueFollowupQuietly(userId, source);
    return true;
  }
  if (row.status === "completed") {
    await recordSkippedCall(userId, source);
    return true;
  }
  return false;
}
