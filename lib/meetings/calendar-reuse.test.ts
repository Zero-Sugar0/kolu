import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { existingCalendarBot } from "@/lib/meetings/calendar-reuse";

describe("existingCalendarBot", () => {
  it("reuses a scheduled calendar bot", () => {
    assert.deepEqual(
      existingCalendarBot({ botId: "bot-1", meetingId: "meeting-1" }),
      { botId: "bot-1", meetingId: "meeting-1" }
    );
  });

  it("returns null when no bot is scheduled", () => {
    assert.equal(existingCalendarBot({ botId: null, meetingId: null }), null);
  });
});
