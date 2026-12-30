// Extract post-meeting artifact availability from a Recall bot retrieve payload.
// Signed download URLs are read only at request time and never persisted.

export type MeetingMediaKind =
  | "audio"
  | "participants"
  | "speaker_timeline"
  | "transcript"
  | "video";

export type RecallMediaShortcuts = {
  audio_mixed?: {
    data?: { download_url?: string | null } | null;
    status?: { code?: string } | null;
  } | null;
  participant_events?: {
    data?: {
      participant_events_download_url?: string | null;
      participants_download_url?: string | null;
      speaker_timeline_download_url?: string | null;
    } | null;
    status?: { code?: string } | null;
  } | null;
  transcript?: {
    data?: { download_url?: string | null } | null;
    status?: { code?: string } | null;
  } | null;
  video_mixed?: {
    data?: { download_url?: string | null } | null;
    status?: { code?: string } | null;
  } | null;
};

export type RecallBotRecording = {
  id?: string;
  media_shortcuts?: RecallMediaShortcuts | null;
  status?: { code?: string } | null;
};

export type RecallBotDetails = {
  id?: string;
  recordings?: RecallBotRecording[] | null;
};

export type ExtractedMeetingMedia = {
  audioMixed: boolean;
  participantEvents: boolean;
  recordingId: string | null;
  speakerTimeline: boolean;
  transcript: boolean;
  videoMixed: boolean;
};

function shortcutReady(
  artifact:
    | {
        data?: Record<string, string | null | undefined> | null;
        status?: { code?: string } | null;
      }
    | null
    | undefined,
  field: string
): boolean {
  if (!artifact) {
    return false;
  }
  const url = artifact.data?.[field];
  if (typeof url === "string" && url.length > 0) {
    return true;
  }
  return artifact.status?.code === "done";
}

export function latestRecording(
  bot: RecallBotDetails
): RecallBotRecording | null {
  const recordings = bot.recordings ?? [];
  return recordings.at(-1) ?? null;
}

export function extractMeetingMedia(
  bot: RecallBotDetails
): ExtractedMeetingMedia {
  const recording = latestRecording(bot);
  const shortcuts = recording?.media_shortcuts ?? null;
  return {
    audioMixed: shortcutReady(shortcuts?.audio_mixed, "download_url"),
    participantEvents: shortcutReady(
      shortcuts?.participant_events,
      "participant_events_download_url"
    ),
    recordingId: recording?.id ?? null,
    speakerTimeline: shortcutReady(
      shortcuts?.participant_events,
      "speaker_timeline_download_url"
    ),
    transcript: shortcutReady(shortcuts?.transcript, "download_url"),
    videoMixed: shortcutReady(shortcuts?.video_mixed, "download_url"),
  };
}

export function downloadUrlForKind(
  bot: RecallBotDetails,
  kind: MeetingMediaKind
): string | null {
  const shortcuts = latestRecording(bot)?.media_shortcuts;
  if (!shortcuts) {
    return null;
  }
  if (kind === "video") {
    return shortcuts.video_mixed?.data?.download_url ?? null;
  }
  if (kind === "audio") {
    return shortcuts.audio_mixed?.data?.download_url ?? null;
  }
  if (kind === "transcript") {
    return shortcuts.transcript?.data?.download_url ?? null;
  }
  if (kind === "speaker_timeline") {
    return (
      shortcuts.participant_events?.data?.speaker_timeline_download_url ?? null
    );
  }
  return shortcuts.participant_events?.data?.participants_download_url ?? null;
}

export function isMeetingMediaKind(value: unknown): value is MeetingMediaKind {
  return (
    value === "audio" ||
    value === "participants" ||
    value === "speaker_timeline" ||
    value === "transcript" ||
    value === "video"
  );
}
