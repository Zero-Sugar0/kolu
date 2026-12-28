import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { meetingLiveContext } from "@/lib/meetings/live-context";

describe("meetingLiveContext", () => {
  it("combines the live roster and recent chat for the speaking agent", () => {
    const text = meetingLiveContext({
      chat: [
        {
          id: "c1",
          participantId: 2,
          receivedAt: "2026-12-28T00:10:00.000Z",
          speaker: "Ama",
          text: "Please paste the invoice link.",
          to: "everyone",
        },
      ],
      lastSpeaker: "Ama",
      participants: [{ id: 2, name: "Ama", present: true, speaking: true }],
    });
    assert.match(text, /People in the meeting now: Ama\./);
    assert.match(text, /Currently speaking: Ama\./);
    assert.match(text, /Ama: Please paste the invoice link\./);
  });
});
