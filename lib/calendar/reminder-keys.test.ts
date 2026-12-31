import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calendarReminderIdempotencyKey } from "@/lib/calendar/reminder-keys";

describe("calendarReminderIdempotencyKey", () => {
  const remindAt = new Date("2026-12-31T15:00:00Z");

  it("reuses one reminder key for the same event and time", () => {
    assert.equal(
      calendarReminderIdempotencyKey({
        eventId: "evt_1",
        kind: "reminder",
        remindAt,
      }),
      calendarReminderIdempotencyKey({
        eventId: "evt_1",
        kind: "reminder",
        remindAt,
      })
    );
  });

  it("gives a chained arm timer its own key", () => {
    assert.notEqual(
      calendarReminderIdempotencyKey({
        armTimerId: "arm_1",
        eventId: "evt_1",
        kind: "arm",
        remindAt,
      }),
      calendarReminderIdempotencyKey({
        armTimerId: "arm_2",
        eventId: "evt_1",
        kind: "arm",
        remindAt,
      })
    );
  });
});
