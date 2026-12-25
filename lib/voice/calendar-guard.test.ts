import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  conflictsFromLookup,
  isCalendarReadTool,
  isCalendarWriteTool,
} from "@/lib/voice/calendar-guard";

describe("calendar guard", () => {
  it("recognises Google Calendar read and write tools", () => {
    assert.equal(isCalendarWriteTool("GOOGLECALENDAR_CREATE_EVENT"), true);
    assert.equal(isCalendarReadTool("GOOGLECALENDAR_FIND_EVENT"), true);
    assert.equal(isCalendarWriteTool("GMAIL_SEND_EMAIL"), false);
  });

  it("finds an overlapping holiday or meeting", () => {
    const conflicts = conflictsFromLookup(
      {
        items: [
          {
            end: { date: "2026-12-27" },
            start: { date: "2026-12-26" },
            summary: "Boxing Day",
          },
        ],
      },
      "2026-12-26T10:00:00Z",
      "2026-12-26T11:00:00Z"
    );
    assert.equal(conflicts[0]?.title, "Boxing Day");
  });
});
