import type { MeetingModelId, MeetingVoiceId } from "@/lib/meetings/options";
import type { ServerFunction } from "@/lib/meetings/think-function-config";

export type CreateMeetingOptions = {
  meetingUrl: string;
  botName?: string;
  aiModel: MeetingModelId;
  voiceModel: MeetingVoiceId;
  meetingContext?: string;
  agentId?: string | null;
  greeting?: string;
};

export type MeetingTools = {
  functions: ServerFunction[];
  prompt: string;
  think: { model: string; provider: string };
};

export const MEETING_TRANSCRIPT_LANGUAGE = "en";

export const REALTIME_WEBHOOK_EVENTS = [
  "transcript.data",
  "participant_events.join",
  "participant_events.leave",
  "participant_events.update",
  "participant_events.chat_message",
  "participant_events.speech_on",
  "participant_events.speech_off",
  "participant_events.webcam_on",
  "participant_events.webcam_off",
  "participant_events.screenshare_on",
  "participant_events.screenshare_off",
] as const;

// Recall matches these as case-insensitive substrings of participant names.
export const BOT_DETECTION_NAME_MATCHES = [
  "notetaker",
  "recorder",
  "assistant",
  "copilot",
  "grain",
  "fellow",
  "tl;dv",
  "read.ai",
  "fathom",
  "otter",
  "fireflies",
  "meeting notes",
] as const;

const DEFAULT_JOIN_MESSAGE =
  "Yed is an AI participant. This call is being recorded for a transcript and follow-up; I can help with context or next steps when useful.";
const DEFAULT_GREETING =
  "Hi, Yed here. I’m an AI meeting assistant, and this call is being recorded for the transcript.";
const KOLO_KEYTERMS = [
  "Yed",
  "Recall.ai",
  "Deepgram",
  "meeting agenda",
  "decision owner",
  "follow-up owner",
  "next steps",
  "risk register",
  "blocker",
  "escalation",
  "customer success",
  "product roadmap",
  "quarterly planning",
  "OKRs",
  "KPIs",
];

export function automaticLeaveConfig(): Record<string, unknown> {
  return {
    bot_detection: {
      using_participant_events: {
        activate_after: 1200,
        timeout: 600,
      },
      using_participant_names: {
        activate_after: 120,
        matches: [...BOT_DETECTION_NAME_MATCHES],
        timeout: 600,
      },
    },
    everyone_left_timeout: { activate_after: null, timeout: 120 },
    in_call_not_recording_timeout: 3600,
    noone_joined_timeout: 1200,
    recording_permission_denied_timeout: 30,
    silence_detection: {
      activate_after: 1200,
      timeout: 3600,
    },
    waiting_room_timeout: 1200,
  };
}

export function buildCreateBotPayload(
  options: CreateMeetingOptions,
  publicUrl: string,
  tools: MeetingTools,
  extras: {
    thinkLiveProvider: unknown;
    thinkProvider: unknown;
  }
): Record<string, unknown> {
  const recordingConfig: Record<string, unknown> = {
    include_bot_in_recording: { audio: true },
    realtime_endpoints: [
      {
        events: [...REALTIME_WEBHOOK_EVENTS],
        type: "webhook",
        url: `${publicUrl}/api/webhooks/recall`,
      },
    ],
    transcript: {
      diarization: { use_separate_streams_when_available: true },
      provider: {
        deepgram_streaming: {
          language: MEETING_TRANSCRIPT_LANGUAGE,
          mip_opt_out: true,
          model: "nova-3",
        },
      },
    },
  };

  return {
    automatic_leave: automaticLeaveConfig(),
    bot_name:
      options.botName?.trim().slice(0, 100) || "Yed — Business Teammate",
    chat: {
      on_bot_join: {
        message: DEFAULT_JOIN_MESSAGE,
        pin: true,
        send_to: "everyone",
      },
    },
    join_at: new Date().toISOString(),
    meeting_url: options.meetingUrl,
    output_media: {
      audio: {
        config: {
          agent: {
            greeting: options.greeting?.trim() || DEFAULT_GREETING,
            language: "en",
            listen: {
              provider: {
                eager_eot_threshold: 0.5,
                eot_threshold: 0.7,
                eot_timeout_ms: 2500,
                keyterms: KOLO_KEYTERMS,
                model: "flux-general-en",
                type: "deepgram",
                version: "v2",
              },
            },
            speak: {
              provider: {
                expressivity: 1,
                model: options.voiceModel,
                speed: 1.05,
                type: "deepgram",
                version: "v2",
              },
            },
            think: {
              functions: tools.functions,
              prompt: tools.prompt,
              provider: extras.thinkProvider,
            },
            think_live: { provider: extras.thinkLiveProvider },
          },
        },
        kind: "deepgram",
      },
    },
    recording_config: recordingConfig,
    variant: {
      google_meet: "web_4_core",
      microsoft_teams: "web_4_core",
      webex: "web_4_core",
      zoom: "web_4_core",
    },
  };
}
