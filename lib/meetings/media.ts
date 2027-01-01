import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  type MeetingMedia,
  type MeetingParticipant,
  type MeetingUtterance,
  meeting,
} from "@/lib/db/schema";
import { finalizeInteraction } from "@/lib/followups/finalize";
import {
  downloadUrlForKind,
  extractMeetingMedia,
  type MeetingMediaKind,
  type RecallBotDetails,
} from "@/lib/meetings/media-shortcuts";
import { recall } from "@/lib/meetings/recall-http";
import { applyParticipantEmail } from "@/lib/meetings/roster";
import { emailsFromRecallTranscript } from "@/lib/meetings/transcript-emails";
import {
  formatMeetingTranscriptText,
  formatSpeakerTimelineText,
  shouldReplaceStoredTranscript,
  storedTranscriptLines,
  utterancesFromRecallTranscript,
} from "@/lib/meetings/transcript-format";

const BACKFILL_TTL_MS = 10 * 60 * 1000;
const backfillAttempts = new Map<string, number>();

export function fetchRecallBot(botId: string): Promise<RecallBotDetails> {
  return recall<RecallBotDetails>(`/bot/${encodeURIComponent(botId)}/`);
}

async function downloadRecallJson(url: string): Promise<unknown> {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Recall media download failed (${response.status}).`);
  }
  return response.json() as Promise<unknown>;
}

function rememberBackfillAttempt(meetingId: string): void {
  backfillAttempts.set(meetingId, Date.now());
}

function recentlyAttemptedBackfill(meetingId: string): boolean {
  const attemptedAt = backfillAttempts.get(meetingId);
  return (
    typeof attemptedAt === "number" &&
    Date.now() - attemptedAt < BACKFILL_TTL_MS
  );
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

export async function backfillMeetingTranscript(
  meetingId: string,
  botId: string
): Promise<MeetingUtterance[] | null> {
  try {
    const [item] = await db
      .select({
        botName: meeting.botName,
        participants: meeting.participants,
        transcript: meeting.transcript,
      })
      .from(meeting)
      .where(eq(meeting.id, meetingId))
      .limit(1);
    if (!item) {
      return null;
    }
    const stored = storedTranscriptLines(item.transcript);
    const bot = await fetchRecallBot(botId);
    const extracted = extractMeetingMedia(bot);
    await db
      .update(meeting)
      .set({
        media: { ...extracted, fetchedAt: new Date().toISOString() },
        updatedAt: new Date(),
      })
      .where(eq(meeting.id, meetingId));
    const downloadUrl = downloadUrlForKind(bot, "transcript");
    if (!downloadUrl) {
      rememberBackfillAttempt(meetingId);
      return stored;
    }
    const transcriptJson = await downloadRecallJson(downloadUrl);
    const incoming = utterancesFromRecallTranscript(transcriptJson, {
      botName: item.botName,
    });
    let roster = item.participants ?? [];
    for (const person of emailsFromRecallTranscript(transcriptJson)) {
      roster = applyParticipantEmail(roster, person);
    }
    if (roster !== item.participants) {
      await db
        .update(meeting)
        .set({
          participants: roster as MeetingParticipant[],
          updatedAt: new Date(),
        })
        .where(eq(meeting.id, meetingId));
    }
    rememberBackfillAttempt(meetingId);
    if (!shouldReplaceStoredTranscript(stored, incoming)) {
      return stored;
    }
    await db
      .update(meeting)
      .set({
        transcript: incoming,
        updatedAt: new Date(),
      })
      .where(eq(meeting.id, meetingId));
    if (stored.length === 0 && incoming.length > 0) {
      const [owner] = await db
        .select({ userId: meeting.userId })
        .from(meeting)
        .where(eq(meeting.id, meetingId))
        .limit(1);
      if (owner) {
        await finalizeInteraction(owner.userId, {
          id: meetingId,
          kind: "meeting",
        });
      }
    }
    return incoming;
  } catch (error) {
    rememberBackfillAttempt(meetingId);
    console.error("[meetings] could not backfill meeting transcript", {
      errorName: error instanceof Error ? error.name : "UnknownError",
      meetingId,
    });
    return null;
  }
}

export async function backfillMeetingTranscriptQuietly(input: {
  botId: string;
  meetingId: string;
  stored: unknown;
}): Promise<MeetingUtterance[] | null> {
  const stored = storedTranscriptLines(input.stored);
  if (stored.length > 0) {
    return stored;
  }
  if (recentlyAttemptedBackfill(input.meetingId)) {
    return stored;
  }
  return await backfillMeetingTranscript(input.meetingId, input.botId);
}

export async function freshMeetingMediaUrl(input: {
  kind: MeetingMediaKind;
  meetingId: string;
  userId: string;
}): Promise<string | null> {
  const loaded = await loadOwnedMeetingMedia(input);
  return loaded?.downloadUrl ?? null;
}

async function loadOwnedMeeting(input: { meetingId: string; userId: string }) {
  const [item] = await db
    .select()
    .from(meeting)
    .where(
      and(eq(meeting.id, input.meetingId), eq(meeting.userId, input.userId))
    )
    .limit(1);
  return item ?? null;
}

async function loadOwnedMeetingMedia(input: {
  kind: MeetingMediaKind;
  meetingId: string;
  userId: string;
}): Promise<{
  bot: RecallBotDetails;
  downloadUrl: string | null;
  meetingId: string;
  transcript: unknown;
} | null> {
  const item = await loadOwnedMeeting(input);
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
  return {
    bot,
    downloadUrl: downloadUrlForKind(bot, input.kind),
    meetingId: item.id,
    transcript: item.transcript,
  };
}

export async function formattedMeetingTranscript(input: {
  meetingId: string;
  userId: string;
}): Promise<string | null> {
  const item = await loadOwnedMeeting(input);
  if (!item) {
    return null;
  }
  let lines = storedTranscriptLines(item.transcript);
  if (lines.length === 0) {
    try {
      const loaded = await loadOwnedMeetingMedia({
        kind: "transcript",
        meetingId: input.meetingId,
        userId: input.userId,
      });
      if (loaded?.downloadUrl) {
        const incoming = utterancesFromRecallTranscript(
          await downloadRecallJson(loaded.downloadUrl),
          { botName: item.botName }
        );
        if (shouldReplaceStoredTranscript(lines, incoming)) {
          const wasEmpty = lines.length === 0;
          lines = incoming;
          await db
            .update(meeting)
            .set({ transcript: incoming, updatedAt: new Date() })
            .where(eq(meeting.id, item.id));
          if (wasEmpty && incoming.length > 0) {
            await finalizeInteraction(input.userId, {
              id: item.id,
              kind: "meeting",
            });
          }
        }
      }
    } catch (error) {
      console.error("[meetings] could not download Recall transcript", {
        errorName: error instanceof Error ? error.name : "UnknownError",
        meetingId: item.id,
      });
    }
  }
  if (lines.length === 0) {
    return null;
  }
  return formatMeetingTranscriptText(lines);
}

export async function formattedSpeakerTimeline(input: {
  meetingId: string;
  userId: string;
}): Promise<string | null> {
  const loaded = await loadOwnedMeetingMedia({
    kind: "speaker_timeline",
    meetingId: input.meetingId,
    userId: input.userId,
  });
  if (!loaded?.downloadUrl) {
    return null;
  }
  return formatSpeakerTimelineText(
    await downloadRecallJson(loaded.downloadUrl)
  );
}

const STREAM_HEADER_NAMES = [
  "accept-ranges",
  "content-length",
  "content-range",
  "content-type",
  "etag",
  "last-modified",
] as const;

export async function streamMeetingMediaFile(input: {
  kind: "audio" | "video";
  meetingId: string;
  range?: string | null;
  userId: string;
}): Promise<Response | null> {
  const downloadUrl = await freshMeetingMediaUrl({
    kind: input.kind,
    meetingId: input.meetingId,
    userId: input.userId,
  });
  if (!downloadUrl) {
    return null;
  }
  const headers = new Headers();
  if (input.range) {
    headers.set("Range", input.range);
  }
  const upstream = await fetch(downloadUrl, {
    cache: "no-store",
    headers,
  });
  if (!upstream.ok && upstream.status !== 206) {
    return null;
  }
  const out = new Headers();
  for (const name of STREAM_HEADER_NAMES) {
    const value = upstream.headers.get(name);
    if (value) {
      out.set(name, value);
    }
  }
  if (!out.has("accept-ranges")) {
    out.set("accept-ranges", "bytes");
  }
  if (!out.has("content-type")) {
    out.set(
      "content-type",
      input.kind === "audio" ? "audio/mpeg" : "video/mp4"
    );
  }
  out.set("cache-control", "private, max-age=60");
  return new Response(upstream.body, {
    headers: out,
    status: upstream.status,
  });
}
