import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  automaticLeaveConfig,
  BOT_DETECTION_NAME_MATCHES,
  buildCreateBotPayload,
  REALTIME_WEBHOOK_EVENTS,
  videoWebsocketUrl,
} from "@/lib/meetings/bot-payload";

const tools = {
  functions: [],
  prompt: "prompt",
  think: { model: "openai/gpt-6-luna", provider: "openai" },
};

describe("automaticLeaveConfig", () => {
  it("sets Recall's automatic leave protections", () => {
    const leave = automaticLeaveConfig();
    assert.deepEqual(leave.everyone_left_timeout, {
      activate_after: null,
      timeout: 120,
    });
    assert.equal(leave.waiting_room_timeout, 1200);
    assert.equal(leave.noone_joined_timeout, 1200);
    assert.equal(leave.in_call_not_recording_timeout, 3600);
    assert.equal(leave.recording_permission_denied_timeout, 30);
    assert.deepEqual(leave.silence_detection, {
      activate_after: 1200,
      timeout: 3600,
    });
    assert.deepEqual(leave.bot_detection, {
      using_participant_events: { activate_after: 1200, timeout: 600 },
      using_participant_names: {
        activate_after: 120,
        matches: [...BOT_DETECTION_NAME_MATCHES],
        timeout: 600,
      },
    });
  });
});

describe("buildCreateBotPayload", () => {
  it("subscribes to chat and live participant awareness events", () => {
    const payload = buildCreateBotPayload(
      {
        aiModel: "openai/gpt-6-luna",
        meetingUrl: "https://meet.google.com/abc-defg-hij",
        voiceModel: "flux-alexis-en",
      },
      "https://app.example",
      tools,
      {
        thinkLiveProvider: { type: "deepgram" },
        thinkProvider: { type: "open_ai" },
      }
    );
    const recording = payload.recording_config as {
      realtime_endpoints: { events: string[]; url: string }[];
    };
    assert.deepEqual(recording.realtime_endpoints[0]?.events, [
      ...REALTIME_WEBHOOK_EVENTS,
    ]);
    assert.equal(
      recording.realtime_endpoints[0]?.url,
      "https://app.example/api/webhooks/recall"
    );
    assert.ok(
      recording.realtime_endpoints[0]?.events.includes(
        "participant_events.chat_message"
      )
    );
    assert.ok(
      recording.realtime_endpoints[0]?.events.includes(
        "participant_events.speech_on"
      )
    );
    assert.deepEqual(payload.automatic_leave, automaticLeaveConfig());
    assert.deepEqual(
      (payload.recording_config as { audio_mixed_mp3: unknown })
        .audio_mixed_mp3,
      {}
    );
  });

  it("puts a future join_at on the Recall create-bot body", () => {
    const payload = buildCreateBotPayload(
      {
        aiModel: "openai/gpt-6-luna",
        joinAt: "2026-12-29T16:00:00.000Z",
        meetingUrl: "https://meet.google.com/abc-defg-hij",
        voiceModel: "flux-alexis-en",
      },
      "https://app.example",
      tools,
      {
        joinAt: "2026-12-29T16:00:00.000Z",
        thinkLiveProvider: { type: "deepgram" },
        thinkProvider: { type: "open_ai" },
      }
    );
    assert.equal(payload.join_at, "2026-12-29T16:00:00.000Z");
  });

  it("adds automatic_video_output when a JPEG avatar is provided", () => {
    const payload = buildCreateBotPayload(
      {
        aiModel: "openai/gpt-6-luna",
        cameraJpegB64: "/9j/4AAQSkZJRgABAQAAAQABAAD",
        meetingUrl: "https://meet.google.com/abc-defg-hij",
        voiceModel: "flux-alexis-en",
      },
      "https://app.example",
      tools,
      {
        thinkLiveProvider: { type: "deepgram" },
        thinkProvider: { type: "open_ai" },
      }
    );
    const video = payload.automatic_video_output as {
      in_call_recording: { kind: string };
    };
    assert.equal(video.in_call_recording.kind, "jpeg");
  });

  it("puts a webpage on the camera through output_media", () => {
    const payload = buildCreateBotPayload(
      {
        aiModel: "openai/gpt-6-luna",
        cameraPageUrl: "https://example.com/avatar",
        meetingUrl: "https://meet.google.com/abc-defg-hij",
        voiceModel: "flux-alexis-en",
      },
      "https://app.example",
      tools,
      {
        thinkLiveProvider: { type: "deepgram" },
        thinkProvider: { type: "open_ai" },
      }
    );
    const media = payload.output_media as {
      camera: { config: { url: string }; kind: string };
    };
    assert.equal(media.camera.kind, "webpage");
    assert.equal(media.camera.config.url, "https://example.com/avatar");
    assert.equal(payload.automatic_video_output, undefined);
  });

  it("subscribes to screenshare PNG frames when inspectScreen is on", () => {
    const payload = buildCreateBotPayload(
      {
        aiModel: "openai/gpt-6-luna",
        inspectScreen: true,
        meetingUrl: "https://meet.google.com/abc-defg-hij",
        voiceModel: "flux-alexis-en",
      },
      "https://app.example",
      tools,
      {
        thinkLiveProvider: { type: "deepgram" },
        thinkProvider: { type: "open_ai" },
        videoWebsocketUrl: "wss://app.example/api/webhooks/recall/video",
      }
    );
    const recording = payload.recording_config as {
      realtime_endpoints: { events: string[]; type: string; url: string }[];
      video_mixed_layout: string;
      video_separate_png: Record<string, never>;
    };
    assert.equal(recording.video_mixed_layout, "gallery_view_v2");
    assert.deepEqual(recording.video_separate_png, {});
    const websocket = recording.realtime_endpoints.find(
      (endpoint) => endpoint.type === "websocket"
    );
    assert.ok(websocket);
    assert.deepEqual(websocket.events, ["video_separate_png.data"]);
  });
});

describe("videoWebsocketUrl", () => {
  it("turns the public HTTPS origin into a wss screenshare URL", () => {
    assert.equal(
      videoWebsocketUrl("https://app.example"),
      "wss://app.example/api/webhooks/recall/video"
    );
  });
});

describe("bot audio is included in the recording and transcript", () => {
  it("includes the bot's own audio so Recall can transcribe the agent", () => {
    const payload = buildCreateBotPayload(
      {
        aiModel: "openai/gpt-6-luna",
        meetingUrl: "https://meet.google.com/abc-defg-hij",
        voiceModel: "flux-alexis-en",
      },
      "https://app.example",
      tools,
      {
        thinkLiveProvider: { type: "deepgram" },
        thinkProvider: { type: "open_ai" },
      }
    );
    const recording = payload.recording_config as {
      include_bot_in_recording: { audio: boolean };
      transcript: {
        diarization: { use_separate_streams_when_available: boolean };
      };
    };
    assert.equal(recording.include_bot_in_recording.audio, true);
    assert.equal(
      recording.transcript.diarization.use_separate_streams_when_available,
      true
    );
  });
});
