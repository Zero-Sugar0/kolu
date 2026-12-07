import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatMeetingTime, meetingHours, meetingJoinedAt } from "./duration";

const joined = (createdAt: string) => ({
  createdAt,
  type: "live",
});

describe("meeting hours", () => {
  it("does not count time spent waiting to be admitted", () => {
    const ended = new Date("2026-12-07T15:00:00.000Z");
    assert.equal(
      meetingHours({
        activity: [
          { createdAt: "2026-12-07T14:00:00.000Z", type: "waiting_room" },
        ],
        endedAt: ended,
      }),
      0
    );
  });

  it("starts at the first moment Kolu is in the meeting and rounds up", () => {
    const ended = new Date("2026-12-07T15:01:05.000Z");
    assert.equal(
      meetingJoinedAt([
        { createdAt: "2026-12-07T14:00:00.000Z", type: "waiting_room" },
        { createdAt: "2026-12-07T14:40:00.000Z", type: "in_meeting" },
        joined("2026-12-07T14:41:00.000Z"),
      ])?.toISOString(),
      "2026-12-07T14:40:00.000Z"
    );
    assert.equal(
      meetingHours({
        activity: [
          { createdAt: "2026-12-07T14:40:00.000Z", type: "in_meeting" },
        ],
        endedAt: ended,
      }),
      22 / 60
    );
  });

  it("reads back as hours and minutes", () => {
    assert.equal(formatMeetingTime(0), "0m");
    assert.equal(formatMeetingTime(6 / 60), "6m");
    assert.equal(formatMeetingTime(1), "1h");
    assert.equal(formatMeetingTime(1.5), "1h 30m");
  });
});
