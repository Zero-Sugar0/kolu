import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { serializeMeeting } from "./serialize";

describe("serializeMeeting", () => {
  it("fills legacy rows whose new JSONB columns are null", () => {
    const serialized = serializeMeeting({
      activity: null,
      aiModel: "openai/gpt-6-luna",
      botName: "Yed",
      chat: null,
      createdAt: new Date("2026-12-01T15:04:00.000Z"),
      endedAt: null,
      error: null,
      id: "11111111-1111-4111-8111-111111111111",
      joinAt: null,
      media: null,
      meetingUrl: "https://meet.google.com/abc-defg-hij",
      participants: null,
      screenshareFrame: null,
      status: "done",
      transcript: null,
      voiceModel: "flux-alexis-en",
    });

    assert.deepEqual(serialized.chat, []);
    assert.deepEqual(serialized.activity, []);
    assert.deepEqual(serialized.transcript, []);
    assert.deepEqual(serialized.participants, []);
    assert.equal(serialized.media, null);
    assert.equal(serialized.screenshareFrame, null);
    assert.equal(serialized.createdAt, "2026-12-01T15:04:00.000Z");
    assert.equal(serialized.joinAt, null);
    assert.equal(serialized.endedAt, null);
    assert.equal(serialized.purpose, null);
    assert.equal(serialized.purposeInstructions, null);
  });

  it("keeps stored chat, media, and ISO timestamps", () => {
    const serialized = serializeMeeting({
      activity: [{ id: "a1", message: "Joined", type: "created" }],
      aiModel: "openai/gpt-6-luna",
      botName: "Yed",
      chat: [{ id: "c1", speaker: "Ama", text: "Hello" }],
      createdAt: "2026-12-01T15:04:00.000Z",
      endedAt: "2026-12-01T16:00:00.000Z",
      error: null,
      id: "11111111-1111-4111-8111-111111111111",
      joinAt: new Date("2026-12-01T15:00:00.000Z"),
      media: { videoMixed: true },
      meetingUrl: "https://meet.google.com/abc-defg-hij",
      participants: [{ id: 1, name: "Ama", present: true }],
      purpose: "last quarter's losses",
      purposeInstructions: "Do not agree a discount.",
      screenshareFrame: {
        blobPath: null,
        capturedAt: "2026-12-01T15:10:00.000Z",
      },
      status: "done",
      transcript: [{ id: "t1", speaker: "Ama", text: "Hello" }],
      voiceModel: "flux-alexis-en",
    });

    assert.equal(serialized.chat.length, 1);
    assert.deepEqual(serialized.media, { videoMixed: true });
    assert.equal(serialized.joinAt, "2026-12-01T15:00:00.000Z");
    assert.equal(serialized.endedAt, "2026-12-01T16:00:00.000Z");
    assert.equal(serialized.purpose, "last quarter's losses");
    assert.equal(serialized.purposeInstructions, "Do not agree a discount.");
  });
});
