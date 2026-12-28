import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { type MeetingMedia, meeting } from "@/lib/db/schema";
import {
  downloadUrlForKind,
  extractMeetingMedia,
  type MeetingMediaKind,
  type RecallBotDetails,
} from "@/lib/meetings/media-shortcuts";
import { recall } from "@/lib/meetings/recall-http";

export function fetchRecallBot(botId: string): Promise<RecallBotDetails> {
  return recall<RecallBotDetails>(`/bot/${encodeURIComponent(botId)}/`);
}

export async function persistMeetingMedia(
  meetingId: string,
  botId: string
): Promise<MeetingMedia | null> {
  try {
    const bot = await fetchRecallBot(botId);
    const extracted = extractMeetingMedia(bot);
    const media: MeetingMedia = {
      ...extracted,
      fetchedAt: new Date().toISOString(),
    };
    await db
      .update(meeting)
      .set({ media, updatedAt: new Date() })
      .where(eq(meeting.id, meetingId));
    return media;
  } catch (error) {
    console.error("[meetings] could not persist post-meeting media", {
      errorName: error instanceof Error ? error.name : "UnknownError",
      meetingId,
    });
    return null;
  }
}

export async function freshMeetingMediaUrl(input: {
  kind: MeetingMediaKind;
  meetingId: string;
  userId: string;
}): Promise<string | null> {
  const [item] = await db
    .select()
    .from(meeting)
    .where(
      and(eq(meeting.id, input.meetingId), eq(meeting.userId, input.userId))
    )
    .limit(1);
  if (!item) {
    return null;
  }
  const bot = await fetchRecallBot(item.botId);
  const extracted = extractMeetingMedia(bot);
  await db
    .update(meeting)
    .set({
      media: { ...extracted, fetchedAt: new Date().toISOString() },
      updatedAt: new Date(),
    })
    .where(eq(meeting.id, item.id));
  return downloadUrlForKind(bot, input.kind);
}
