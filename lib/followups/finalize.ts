import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { meeting, voiceCall } from "@/lib/db/schema";
import {
  callHasConversation,
  conversationCount,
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
        chat: meeting.chat,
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
    const chatLines = conversationCount(row.chat);
    if (
      meetingNeedsFollowup({
        chatLines,
        status: row.status,
        transcriptLines,
      })
    ) {
      await queueFollowupQuietly(userId, source);
      return true;
    }
    if (
      meetingHasEnded(row.status) &&
      transcriptLines === 0 &&
      chatLines === 0
    ) {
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
      voicemail: voiceCall.voicemail,
    })
    .from(voiceCall)
    .where(and(eq(voiceCall.id, source.id), eq(voiceCall.userId, userId)))
    .limit(1);
  if (!row) {
    return false;
  }
  if (
    callHasConversation({
      durationSeconds: row.durationSeconds ?? 0,
      messageCount: conversationCount(row.messages),
      status: row.status,
      transcript: row.transcript,
      voicemail: row.voicemail,
    })
  ) {
    await queueFollowupQuietly(userId, source);
    return true;
  }
  if (row.status === "completed" || row.voicemail) {
    await recordSkippedCall(userId, source);
    return true;
  }
  return false;
}
