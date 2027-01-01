import assert from "node:assert/strict";
import { test } from "node:test";
import { findFreeSlots } from "@/lib/calendar/free-slots";

const base = {
  durationMinutes: 60,
  endHour: 17,
  eventMinutes: 30,
  limit: 5,
  startHour: 9,
  timeZone: "UTC",
};

test("offers slots inside working hours and skips busy times", () => {
  const slots = findFreeSlots({
    ...base,
    busyStarts: [new Date("2027-01-05T09:00:00Z")],
    from: new Date("2027-01-05T08:00:00Z"),
    to: new Date("2027-01-05T12:00:00Z"),
  });
  assert.ok(slots.length > 0);
  assert.equal(slots[0].start.toISOString(), "2027-01-05T09:30:00.000Z");
});

test("never offers a time outside working hours", () => {
  const slots = findFreeSlots({
    ...base,
    busyStarts: [],
    from: new Date("2027-01-05T05:00:00Z"),
    to: new Date("2027-01-05T08:00:00Z"),
  });
  assert.deepEqual(slots, []);
});

test("returns slots that do not overlap each other", () => {
  const slots = findFreeSlots({
    ...base,
    busyStarts: [],
    from: new Date("2027-01-05T09:00:00Z"),
    to: new Date("2027-01-05T13:00:00Z"),
  });
  for (let i = 1; i < slots.length; i += 1) {
    assert.ok(slots[i].start >= slots[i - 1].end);
  }
});
