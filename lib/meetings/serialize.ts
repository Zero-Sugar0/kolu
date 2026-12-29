// JSON-safe meeting rows for GET /api/meetings. Older rows can still have
// null JSONB columns from before chat, media, and screenshare landed.

export type MeetingListRow = {
  activity?: unknown;
  aiModel: string;
  botName: string;
  chat?: unknown;
  createdAt: Date | string;
  endedAt?: Date | string | null;
  error: string | null;
  id: string;
  joinAt?: Date | string | null;
  media?: unknown;
  meetingUrl: string;
  participants?: unknown;
  purpose?: string | null;
  purposeInstructions?: string | null;
  screenshareFrame?: unknown;
  status: string;
  transcript?: unknown;
  voiceModel: string;
};

export type SerializedMeeting = {
  activity: unknown[];
  aiModel: string;
  botName: string;
  chat: unknown[];
  createdAt: string;
  endedAt: string | null;
  error: string | null;
  id: string;
  joinAt: string | null;
  media: unknown;
  meetingUrl: string;
  participants: unknown[];
  purpose: string | null;
  purposeInstructions: string | null;
  screenshareFrame: unknown;
  status: string;
  transcript: unknown[];
  voiceModel: string;
};

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function toIsoString(
  value: Date | string | null | undefined
): string | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date.toISOString();
}

export function serializeMeeting(row: MeetingListRow): SerializedMeeting {
  return {
    activity: asArray(row.activity),
    aiModel: row.aiModel,
    botName: row.botName,
    chat: asArray(row.chat),
    createdAt: toIsoString(row.createdAt) ?? new Date(0).toISOString(),
    endedAt: toIsoString(row.endedAt),
    error: row.error,
    id: row.id,
    joinAt: toIsoString(row.joinAt),
    media: row.media ?? null,
    meetingUrl: row.meetingUrl,
    participants: asArray(row.participants),
    purpose: row.purpose ?? null,
    purposeInstructions: row.purposeInstructions ?? null,
    screenshareFrame: row.screenshareFrame ?? null,
    status: row.status,
    transcript: asArray(row.transcript),
    voiceModel: row.voiceModel,
  };
}

export function serializeMeetings(rows: MeetingListRow[]): SerializedMeeting[] {
  return rows.map(serializeMeeting);
}
