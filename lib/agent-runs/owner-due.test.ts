import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dueKinds } from "@/lib/agent-runs/owner-due";

const NY = "America/New_York";
const weekdays = [1, 2, 3, 4, 5, 6, 7];

describe("dueKinds", () => {
  it("runs the check-in at a chosen time", () => {
    const kinds = dueKinds(
      {
        checkInDays: weekdays,
        checkInTimes: ["07:30"],
        lastCheckInAt: null,
        timeZone: NY,
      },
      new Date("2026-12-16T12:32:00Z")
    );
    assert.deepEqual(kinds, { checkIn: true });
  });

  it("does nothing for an owner with no times set", () => {
    const kinds = dueKinds(
      {
        checkInDays: weekdays,
        checkInTimes: [],
        lastCheckInAt: null,
        timeZone: NY,
      },
      new Date("2026-12-16T12:32:00Z")
    );
    assert.deepEqual(kinds, { checkIn: false });
  });

  it("uses UTC when the owner has no time zone", () => {
    const kinds = dueKinds(
      {
        checkInDays: weekdays,
        checkInTimes: ["12:30"],
        lastCheckInAt: null,
        timeZone: null,
      },
      new Date("2026-12-16T12:32:00Z")
    );
    assert.equal(kinds.checkIn, true);
  });
});
