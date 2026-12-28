import { resolveJoinAt } from "@/lib/meetings/join-at";
import {
  isMeetingVoice,
  MEETING_THINK_LIVE_PROVIDER,
  type MeetingModelId,
  type MeetingVoiceId,
} from "@/lib/meetings/options";
import {
  automaticVideoOutput,
  webpageOutput,
} from "@/lib/meetings/output-media";
import type { ServerFunction } from "@/lib/meetings/think-function-config";
import { thinkProviderConfig } from "@/lib/voice/think-provider";

export type MeetingTools = {
  functions: ServerFunction[];
  prompt: string;
  think: { model: string; provider: string };
};

export type CreateMeetingOptions = {
  agentId?: string | null;
  aiModel: MeetingModelId;
  botName?: string;
  cameraJpegB64?: string;
  cameraPageUrl?: string;
  greeting?: string;
  inspectScreen?: boolean;
  joinAt?: string;
  meetingContext?: string;
  meetingUrl: string;
  screensharePageUrl?: string;
  voiceModel: MeetingVoiceId;
};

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
const MEETING_TRANSCRIPT_LANGUAGE = "en";

export function buildCreateBotPayload(
  options: CreateMeetingOptions,
  publicUrl: string,
  tools: MeetingTools,
  extras?: {
    joinAt?: string;
    now?: Date;
    videoWebsocketUrl?: string | null;
  }
): Record<string, unknown> {
  if (!isMeetingVoice(options.voiceModel)) {
    throw new Error("Choose a supported Deepgram voice.");
  }
  const join = extras?.joinAt
    ? { iso: extras.joinAt, scheduled: true }
    : resolveJoinAt(options.joinAt, extras?.now);
  const realtimeEvents = [
    "transcript.data",
    "participant_events.join",
    "participant_events.leave",
    "participant_events.update",
    "participant_events.screenshare_on",
    "participant_events.screenshare_off",
  ];
  const recordingConfig: Record<string, unknown> = {
    audio_mixed_mp3: {},
    include_bot_in_recording: { audio: true },
    realtime_endpoints: [
      {
        events: realtimeEvents,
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
    const websocketUrl = extras?.videoWebsocketUrl;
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

  const outputMedia: Record<string, unknown> = {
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
            provider: thinkProviderConfig(tools.think),
          },
          think_live: { provider: MEETING_THINK_LIVE_PROVIDER },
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
    automatic_leave: {
      everyone_left_timeout: { activate_after: null, timeout: 120 },
      waiting_room_timeout: 1200,
    },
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

  // A webpage camera already occupies the bot video. A static JPEG is only
  // used when the camera is otherwise idle.
  if (options.cameraJpegB64?.trim() && !options.cameraPageUrl?.trim()) {
    payload.automatic_video_output = automaticVideoOutput(
      options.cameraJpegB64
    );
  }

  return payload;
}

export function videoWebsocketUrl(publicUrl: string): string {
  const url = new URL(publicUrl);
  url.protocol = url.protocol === "http:" ? "ws:" : "wss:";
  url.pathname = "/api/webhooks/recall/video";
  url.search = "";
  return url.toString().replace(/\/$/, "");
}
