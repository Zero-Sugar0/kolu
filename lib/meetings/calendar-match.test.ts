import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calendarEventNearJoin,
  meetingUrlsMatch,
  normalizeMeetingUrl,
} from "@/lib/meetings/calendar-match";

describe("calendar meeting match", () => {
  it("matches the same meeting URL without query strings", () => {
    assert.equal(
      meetingUrlsMatch(
        "https://meet.google.com/abc-defg-hij?authuser=0",
        "https://meet.google.com/abc-defg-hij"
      ),
      true
    );
    assert.equal(
      normalizeMeetingUrl("https://Zoom.us/j/123/"),
      "https://zoom.us/j/123"
    );
  });

  it("treats a join near the event start as the same meeting", () => {
    const start = new Date("2027-01-01T10:00:00.000Z");
    assert.equal(
      calendarEventNearJoin({
        endTime: new Date("2027-01-01T11:00:00.000Z"),
        joinAt: new Date("2027-01-01T10:05:00.000Z"),
        startTime: start,
      }),
      true
    );
    assert.equal(
      calendarEventNearJoin({
        endTime: new Date("2027-01-01T11:00:00.000Z"),
        joinAt: new Date("2027-01-01T18:00:00.000Z"),
        startTime: start,
      }),
      false
    );
  });
});
