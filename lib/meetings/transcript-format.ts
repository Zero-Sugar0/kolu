// Convert Recall's completed transcript JSON and stored meeting segments into
// the utterance rows and human-readable text the Meetings page uses.

import { transcriptTextFromWords } from "@/lib/meetings/transcript";

export type RecallTranscriptWord = {
  end_timestamp?: { absolute?: string | null; relative?: number | null } | null;
  start_timestamp?: {
    absolute?: string | null;
    relative?: number | null;
  } | null;
  text?: string | null;
};

export type RecallTranscriptEntry = {
  language_code?: string | null;
  participant?: {
    id?: number | string | null;
    name?: string | null;
  } | null;
  words?: RecallTranscriptWord[] | null;
};

export type FormattedTranscriptLine = {
  endSeconds: number | null;
  id: string;
  participantId: number | null;
  receivedAt: string;
  speaker: string;
  startSeconds: number | null;
  text: string;
};

export type RecallSpeakerTimelineEntry = {
  end_timestamp?: { absolute?: string | null; relative?: number | null } | null;
  participant?: {
    id?: number | string | null;
    name?: string | null;
  } | null;
  start_timestamp?: {
    absolute?: string | null;
    relative?: number | null;
  } | null;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function relativeSeconds(
  stamp: { relative?: number | null } | null | undefined
): number | null {
  return typeof stamp?.relative === "number" && Number.isFinite(stamp.relative)
    ? stamp.relative
    : null;
}

function participantIdOf(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = Number.parseInt(value, 10);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function speakerName(value: unknown): string {
  return typeof value === "string" && value.trim()
    ? value.trim()
    : "Participant";
}

// Recall assigns the meeting bot this speaker id when include_bot_in_recording
// and perfect diarization are both on. The bot's name comes back null.
export const RECALL_BOT_PARTICIPANT_ID = 2_147_483_647;

const DEFAULT_TRANSCRIPT_BOT_NAME = "Yed — Business Teammate";

export type TranscriptSpeakerParticipant = {
  id?: number | string | null;
  name?: string | null;
};

export function resolveTranscriptSpeaker(
  participant: TranscriptSpeakerParticipant | null | undefined,
  botName?: string | null
): string {
  const name =
    typeof participant?.name === "string" ? participant.name.trim() : "";
  if (name) {
    return name;
  }
  if (participantIdOf(participant?.id) === RECALL_BOT_PARTICIPANT_ID) {
    const resolvedBotName = typeof botName === "string" ? botName.trim() : "";
    return resolvedBotName || DEFAULT_TRANSCRIPT_BOT_NAME;
  }
  return "Participant";
}

function speakerParticipantFromRecord(
  participant: Record<string, unknown> | null
): TranscriptSpeakerParticipant | null {
  if (!participant) {
    return null;
  }
  return {
    id:
      typeof participant.id === "number" || typeof participant.id === "string"
        ? participant.id
        : null,
    name: typeof participant.name === "string" ? participant.name : null,
  };
}

export function formatMeetingTimestamp(
  seconds: number | null | undefined
): string {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) {
    return "";
  }
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(secs).padStart(2, "0");
  if (hours > 0) {
    return `${hours}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function transcriptCharCount(
  lines: Array<{ text?: string | null }> | null | undefined
): number {
  if (!Array.isArray(lines)) {
    return 0;
  }
  let total = 0;
  for (const line of lines) {
    total += (line.text ?? "").trim().length;
  }
  return total;
}

export function storedTranscriptLines(
  value: unknown
): FormattedTranscriptLine[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const lines: FormattedTranscriptLine[] = [];
  for (const [index, entry] of value.entries()) {
    const row = asRecord(entry);
    if (!row) {
      continue;
    }
    const text = typeof row.text === "string" ? row.text.trim() : "";
    if (!text) {
      continue;
    }
    lines.push({
      endSeconds:
        typeof row.endSeconds === "number" && Number.isFinite(row.endSeconds)
          ? row.endSeconds
          : null,
      id: typeof row.id === "string" && row.id ? row.id : `stored-${index}`,
      participantId: participantIdOf(row.participantId),
      receivedAt:
        typeof row.receivedAt === "string" && row.receivedAt
          ? row.receivedAt
          : new Date(0).toISOString(),
      speaker: speakerName(row.speaker),
      startSeconds:
        typeof row.startSeconds === "number" &&
        Number.isFinite(row.startSeconds)
          ? row.startSeconds
          : null,
      text,
    });
  }
  return lines;
}

export function utterancesFromRecallTranscript(
  payload: unknown,
  options?: { botName?: string | null }
): FormattedTranscriptLine[] {
  if (!Array.isArray(payload)) {
    return [];
  }
  const lines: FormattedTranscriptLine[] = [];
  for (const [index, raw] of payload.entries()) {
    const entry = asRecord(raw) as RecallTranscriptEntry | null;
    if (!entry) {
      continue;
    }
    const words = Array.isArray(entry.words) ? entry.words : [];
    const text = transcriptTextFromWords(words);
    if (!text) {
      continue;
    }
    const first = words.at(0);
    const last = words.at(-1);
    const startSeconds = relativeSeconds(first?.start_timestamp);
    const receivedAt =
      typeof first?.start_timestamp?.absolute === "string" &&
      first.start_timestamp.absolute
        ? first.start_timestamp.absolute
        : new Date(0).toISOString();
    const participant = asRecord(entry.participant);
    lines.push({
      endSeconds: relativeSeconds(last?.end_timestamp),
      id: `recall-${index}-${startSeconds ?? "na"}-${text.slice(0, 24)}`,
      participantId: participantIdOf(participant?.id),
      receivedAt,
      speaker: resolveTranscriptSpeaker(
        speakerParticipantFromRecord(participant),
        options?.botName
      ),
      startSeconds,
      text,
    });
  }
  return lines;
}

export function shouldReplaceStoredTranscript(
  stored: Array<{ text?: string | null }> | null | undefined,
  incoming: Array<{ text?: string | null }>
): boolean {
  if (incoming.length === 0) {
    return false;
  }
  const storedLines = Array.isArray(stored) ? stored : [];
  if (storedLines.length === 0) {
    return true;
  }
  return transcriptCharCount(incoming) > transcriptCharCount(storedLines);
}

export function formatMeetingTranscriptText(
  lines: Array<{
    speaker?: string | null;
    startSeconds?: number | null;
    text?: string | null;
  }>
): string {
  const usable = lines.filter((line) => (line.text ?? "").trim());
  if (usable.length === 0) {
    return "No transcript was captured for this meeting.\n";
  }
  return `${usable
    .map((line) => {
      const stamp = formatMeetingTimestamp(line.startSeconds);
      const speaker = speakerName(line.speaker);
      const text = (line.text ?? "").trim();
      return stamp ? `[${stamp}] ${speaker}: ${text}` : `${speaker}: ${text}`;
    })
    .join("\n")}\n`;
}

export function formatSpeakerTimelineText(payload: unknown): string {
  if (!Array.isArray(payload) || payload.length === 0) {
    return "No speaker timeline was captured for this meeting.\n";
  }
  const rows: string[] = [];
  for (const raw of payload) {
    const entry = asRecord(raw) as RecallSpeakerTimelineEntry | null;
    if (!entry) {
      continue;
    }
    const start = formatMeetingTimestamp(
      relativeSeconds(entry.start_timestamp)
    );
    const end = formatMeetingTimestamp(relativeSeconds(entry.end_timestamp));
    const speaker = speakerName(asRecord(entry.participant)?.name);
    if (start && end) {
      rows.push(`${start}–${end}  ${speaker}`);
    } else if (start) {
      rows.push(`${start}  ${speaker}`);
    } else {
      rows.push(speaker);
    }
  }
  if (rows.length === 0) {
    return "No speaker timeline was captured for this meeting.\n";
  }
  return `Speaker timeline\n\n${rows.join("\n")}\n`;
}
