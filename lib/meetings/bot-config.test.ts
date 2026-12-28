import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCreateBotPayload, videoWebsocketUrl } from "./bot-config";

const tools = {
  functions: [],
  prompt: "Join the meeting.",
  think: { model: "openai/gpt-6-luna", provider: "openai" },
};

const base = {
  aiModel: "openai/gpt-6-luna",
  meetingUrl: "https://meet.google.com/abc-defg-hij",
  voiceModel: "flux-alexis-en",
};

describe("buildCreateBotPayload", () => {
  it("puts a future join_at on the Recall create-bot body", () => {
    const payload = buildCreateBotPayload(base, "https://app.example", tools, {
      joinAt: "2026-12-29T16:00:00.000Z",
      now: new Date("2026-12-28T12:00:00.000Z"),
    });
    assert.equal(payload.join_at, "2026-12-29T16:00:00.000Z");
    assert.equal(payload.meeting_url, base.meetingUrl);
  });

  it("adds automatic_video_output when a JPEG avatar is provided", () => {
    const payload = buildCreateBotPayload(
      { ...base, cameraJpegB64: "/9j/4AAQSkZJRgABAQAAAQABAAD" },
      "https://app.example",
      tools
    );
    const video = payload.automatic_video_output as {
      in_call_recording: { kind: string };
    };
    assert.equal(video.in_call_recording.kind, "jpeg");
  });

  it("puts a webpage on the camera through output_media", () => {
    const payload = buildCreateBotPayload(
      { ...base, cameraPageUrl: "https://example.com/avatar" },
      "https://app.example",
      tools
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
      { ...base, inspectScreen: true },
      "https://app.example",
      tools,
      { videoWebsocketUrl: "wss://app.example/api/webhooks/recall/video" }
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

  it("requests mixed MP3 audio for post-meeting playback", () => {
    const payload = buildCreateBotPayload(base, "https://app.example", tools);
    const recording = payload.recording_config as { audio_mixed_mp3: unknown };
    assert.deepEqual(recording.audio_mixed_mp3, {});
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
