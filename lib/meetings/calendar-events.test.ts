import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calendarDedupKey,
  calendarEventTitle,
  calendarJoinAt,
  shouldScheduleCalendarBot,
} from "./calendar-events";

describe("calendar event scheduling", () => {
  it("reads a Google summary or an Outlook subject", () => {
    assert.equal(
      calendarEventTitle({ id: "1", raw: { summary: "Board sync" } }),
      "Board sync"
    );
    assert.equal(
      calendarEventTitle({ id: "2", raw: { subject: "Customer call" } }),
      "Customer call"
    );
    assert.equal(
      calendarEventTitle({ id: "3", title: "Stored board sync" }),
      "Stored board sync"
    );
  });

  it("schedules only future events with auto-join and a meeting URL", () => {
    const now = new Date("2026-12-28T12:00:00.000Z");
    assert.equal(
      shouldScheduleCalendarBot({
        autoJoin: true,
        event: {
          end_time: "2026-12-28T16:00:00.000Z",
          id: "evt",
          meeting_url: "https://meet.google.com/abc-defg-hij",
          start_time: "2026-12-28T15:00:00.000Z",
        },
        now,
      }),
      true
    );
    assert.equal(
      shouldScheduleCalendarBot({
        autoJoin: false,
        event: {
          id: "evt",
          meeting_url: "https://meet.google.com/abc-defg-hij",
        },
        now,
      }),
      false
    );
    assert.equal(
      shouldScheduleCalendarBot({
        autoJoin: true,
        event: {
          id: "evt",
          is_deleted: true,
          meeting_url: "https://zoom.us/j/1",
        },
        now,
      }),
      false
    );
  });

  it("builds a per-user dedupe key and joins a minute early when there is time", () => {
    assert.equal(
      calendarDedupKey({
        meetingUrl: "https://meet.google.com/abc-defg-hij",
        startTime: "2026-12-29T16:00:00.000Z",
        userId: "user-1",
      }),
      "user-1-2026-12-29T16:00:00.000Z-https://meet.google.com/abc-defg-hij"
    );
    assert.equal(
      calendarJoinAt(
        "2026-12-29T16:00:00.000Z",
        new Date("2026-12-28T12:00:00.000Z")
      ),
      "2026-12-29T15:59:00.000Z"
    );
  });
});
