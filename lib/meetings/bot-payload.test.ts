import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  automaticLeaveConfig,
  BOT_DETECTION_NAME_MATCHES,
  buildCreateBotPayload,
  REALTIME_WEBHOOK_EVENTS,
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
  });
});
