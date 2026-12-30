import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  newDueSelection,
  oldDueSelection,
  ownerMayBeDue,
} from "@/lib/agent-runs/due-prefilter";

const NY = "America/New_York";
const weekdays = [1, 2, 3, 4, 5];

const owner = {
  checkInDays: weekdays,
  checkInTimes: ["07:30"],
  lastCheckInAt: null,
  timeZone: NY,
};

describe("daily-check due prefilter", () => {
  it("matches the old JS selection for due, idle, missed, and completed slots", () => {
    const cases = [
      new Date("2026-12-16T12:32:00Z"),
      new Date("2026-12-16T13:00:00Z"),
      new Date("2026-12-16T14:30:00Z"),
      new Date("2026-12-16T18:00:00Z"),
      new Date("2026-12-19T12:32:00Z"),
    ];
    for (const now of cases) {
      assert.equal(
        newDueSelection(owner, now),
        oldDueSelection(owner, now),
        now.toISOString()
      );
    }
    assert.equal(
      newDueSelection(
        { ...owner, lastCheckInAt: new Date("2026-12-16T12:31:00Z") },
        new Date("2026-12-16T12:40:00Z")
      ),
      oldDueSelection(
        { ...owner, lastCheckInAt: new Date("2026-12-16T12:31:00Z") },
        new Date("2026-12-16T12:40:00Z")
      )
    );
  });

  it("never drops an owner the old check would run", () => {
    const now = new Date("2026-12-16T12:32:00Z");
    assert.equal(oldDueSelection(owner, now), true);
    assert.equal(ownerMayBeDue(owner, now), true);
  });

  it("skips idle hours, guests, empty times, and suspended owners", () => {
    assert.equal(ownerMayBeDue(owner, new Date("2026-12-16T18:00:00Z")), false);
    assert.equal(
      ownerMayBeDue(
        { ...owner, isAnonymous: true },
        new Date("2026-12-16T12:32:00Z")
      ),
      false
    );
    assert.equal(
      ownerMayBeDue(
        { ...owner, checkInTimes: [] },
        new Date("2026-12-16T12:32:00Z")
      ),
      false
    );
    assert.equal(
      ownerMayBeDue(
        {
          ...owner,
          proactiveFailedAt: new Date("2026-12-16T10:00:00Z"),
          proactiveFailures: 3,
        },
        new Date("2026-12-16T12:32:00Z")
      ),
      false
    );
  });
});
