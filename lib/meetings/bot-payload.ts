import { firstTurnIntroduction } from "@/lib/meetings/greeting";
import { resolveJoinAt } from "@/lib/meetings/join-at";
import type { MeetingModelId, MeetingVoiceId } from "@/lib/meetings/options";
import {
  automaticVideoOutput,
  webpageOutput,
} from "@/lib/meetings/output-media";
import type { ServerFunction } from "@/lib/meetings/think-function-config";

export type CreateMeetingOptions = {
  meetingUrl: string;
  botName?: string;
  aiModel: MeetingModelId;
  voiceModel: MeetingVoiceId;
  meetingContext?: string;
  agentId?: string | null;
  greeting?: string;
  purpose?: string | null;
  purposeInstructions?: string | null;
  cameraJpegB64?: string;
  cameraPageUrl?: string;
  inspectScreen?: boolean;
  joinAt?: string;
  screensharePageUrl?: string;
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

export function videoWebsocketUrl(publicUrl: string): string {
  const url = new URL(publicUrl);
  url.protocol = url.protocol === "http:" ? "ws:" : "wss:";
  url.pathname = "/api/webhooks/recall/video";
  url.search = "";
  return url.toString().replace(/\/$/, "");
}

export function buildCreateBotPayload(
  options: CreateMeetingOptions,
  publicUrl: string,
  tools: MeetingTools,
  extras: {
    joinAt?: string;
    now?: Date;
    thinkLiveProvider: unknown;
    thinkProvider: unknown;
    videoWebsocketUrl?: string | null;
  }
): Record<string, unknown> {
  const join = extras.joinAt
    ? { iso: extras.joinAt, scheduled: true }
    : resolveJoinAt(options.joinAt, extras.now);
  const recordingConfig: Record<string, unknown> = {
    audio_mixed_mp3: {},
    // Include the bot so Recall can transcribe its spoken lines. Perfect
    // diarization is already enabled below. audio true also copies the bot into
    // audio_mixed_raw; Recall warns that feeding that stream back into an agent
    // causes a feedback loop. Yed uses output_media.audio.kind "deepgram" and
    // does not consume audio_mixed_raw.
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

  if (options.inspectScreen) {
    recordingConfig.video_mixed_layout = "gallery_view_v2";
    recordingConfig.video_separate_png = {};
    const websocketUrl = extras.videoWebsocketUrl;
    if (websocketUrl) {
      const endpoints = recordingConfig.realtime_endpoints as Record<
        string,
        unknown
      >[];
      endpoints.push({
        events: ["video_separate_png.data"],
        type: "websocket",
        url: websocketUrl,
      });
    }
  }

  const spokenGreeting = options.greeting?.trim() ?? "";
  const thinkPrompt = spokenGreeting
    ? `${tools.prompt}\n\n${firstTurnIntroduction(spokenGreeting)}`
    : tools.prompt;
  // Deepgram documents agent.greeting as optional. Omitting it keeps the agent
  // silent until someone speaks, then the first-turn prompt introduces Yed.
  const outputMedia: Record<string, unknown> = {
    audio: {
      config: {
        agent: {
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
            prompt: thinkPrompt,
            provider: extras.thinkProvider,
          },
          think_live: { provider: extras.thinkLiveProvider },
        },
      },
      kind: "deepgram",
    },
  };
  if (options.cameraPageUrl?.trim()) {
    outputMedia.camera = webpageOutput(options.cameraPageUrl);
  }
  if (options.screensharePageUrl?.trim()) {
    outputMedia.screenshare = webpageOutput(options.screensharePageUrl);
  }

  const payload: Record<string, unknown> = {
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
    join_at: join.iso,
    meeting_url: options.meetingUrl,
    output_media: outputMedia,
    recording_config: recordingConfig,
    variant: {
      google_meet: "web_4_core",
      microsoft_teams: "web_4_core",
      webex: "web_4_core",
      zoom: "web_4_core",
    },
  };

  if (options.cameraJpegB64?.trim() && !options.cameraPageUrl?.trim()) {
    payload.automatic_video_output = automaticVideoOutput(
      options.cameraJpegB64
    );
  }

  return payload;
}
