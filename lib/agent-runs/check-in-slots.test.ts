import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isCheckInDue,
  latestDueSlot,
  MAX_CHECK_IN_TIMES,
  normaliseCheckInDays,
  normaliseCheckInTimes,
  slotInstant,
} from "@/lib/agent-runs/check-in-slots";

// Wednesday 16 December 2026. New York is UTC-5 in December.
const NY = "America/New_York";
const at = (iso: string) => new Date(iso);

describe("normaliseCheckInTimes", () => {
  it("keeps valid times, unique and in order", () => {
    assert.deepEqual(normaliseCheckInTimes(["12:00", "07:30", "12:00"]), [
      "07:30",
      "12:00",
    ]);
  });

  it("rejects times off the 15-minute grid or malformed", () => {
    assert.equal(normaliseCheckInTimes(["07:10"]), null);
    assert.equal(normaliseCheckInTimes(["25:00"]), null);
    assert.equal(normaliseCheckInTimes(["7:30"]), null);
  });

  it("allows as many as twelve, and no more", () => {
    const twelve = Array.from(
      { length: MAX_CHECK_IN_TIMES },
      (_, i) => `${String(i + 6).padStart(2, "0")}:00`
    );
    assert.ok(normaliseCheckInTimes(twelve));
    assert.equal(normaliseCheckInTimes([...twelve, "23:00"]), null);
  });
});

describe("normaliseCheckInDays", () => {
  it("needs at least one day, from Monday (1) to Sunday (7)", () => {
    assert.deepEqual(normaliseCheckInDays([5, 1, 1]), [1, 5]);
    assert.equal(normaliseCheckInDays([]), null);
    assert.equal(normaliseCheckInDays([0]), null);
    assert.equal(normaliseCheckInDays([8]), null);
  });
});

describe("slotInstant", () => {
  it("places a local time on the right moment in the owner's zone", () => {
    assert.equal(
      slotInstant(at("2026-12-16T12:32:00Z"), NY, "07:30").toISOString(),
      "2026-12-16T12:30:00.000Z"
    );
  });
});

describe("isCheckInDue", () => {
  const weekdays = [1, 2, 3, 4, 5];

  it("is due just after a chosen time that has not run yet", () => {
    assert.equal(
      isCheckInDue({
        days: weekdays,
        lastCheckInAt: null,
        now: at("2026-12-16T12:32:00Z"),
        times: ["07:30"],
        timeZone: NY,
      }),
      true
    );
  });

  it("is not due again once that time has run", () => {
    assert.equal(
      isCheckInDue({
        days: weekdays,
        lastCheckInAt: at("2026-12-16T12:31:00Z"),
        now: at("2026-12-16T12:40:00Z"),
        times: ["07:30"],
        timeZone: NY,
      }),
      false
    );
  });

  it("runs each of several times in turn", () => {
    const times = ["07:30", "12:00", "17:00"];
    assert.equal(
      isCheckInDue({
        days: weekdays,
        lastCheckInAt: at("2026-12-16T12:31:00Z"),
        now: at("2026-12-16T17:05:00Z"),
        times,
        timeZone: NY,
      }),
      true
    );
  });

  it("skips a time that was missed by more than the grace period", () => {
    assert.equal(
      isCheckInDue({
        days: weekdays,
        lastCheckInAt: null,
        now: at("2026-12-16T14:30:00Z"),
        times: ["07:30"],
        timeZone: NY,
      }),
      false
    );
  });

  it("is still due at the next hourly tick after a quarter-hour slot", () => {
    // 07:15 in New York is 12:15 UTC. The next hourly tick is 13:00 UTC.
    assert.equal(
      isCheckInDue({
        days: weekdays,
        lastCheckInAt: null,
        now: at("2026-12-16T13:00:00Z"),
        times: ["07:15"],
        timeZone: NY,
      }),
      true
    );
  });

  it("does nothing on a day the owner has not chosen", () => {
    // Saturday 19 December.
    assert.equal(
      isCheckInDue({
        days: weekdays,
        lastCheckInAt: null,
        now: at("2026-12-19T12:32:00Z"),
        times: ["07:30"],
        timeZone: NY,
      }),
      false
    );
  });

  it("does nothing when no times are chosen", () => {
    assert.equal(
      isCheckInDue({
        days: weekdays,
        lastCheckInAt: null,
        now: at("2026-12-16T12:32:00Z"),
        times: [],
        timeZone: NY,
      }),
      false
    );
  });
});

describe("latestDueSlot", () => {
  it("returns the slot a concurrent claim must still sit before", () => {
    const slot = latestDueSlot({
      days: [1, 2, 3, 4, 5],
      now: at("2026-12-16T12:32:00Z"),
      times: ["07:30"],
      timeZone: NY,
    });
    assert.equal(slot?.toISOString(), "2026-12-16T12:30:00.000Z");
  });
});
