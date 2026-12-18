import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addDays,
  isValidTimeZone,
  startOfDay,
  wallClock,
  zoneOrUtc,
} from "@/lib/dashboard/zone";

describe("wallClock", () => {
  it("gives the local day, hour and weekday", () => {
    // 03:00 UTC on Friday 18 December is 22:00 on Thursday 17 December in New York.
    const clock = wallClock(
      new Date("2026-12-18T03:00:00Z"),
      "America/New_York"
    );
    assert.deepEqual(clock, { day: "2026-12-17", hour: 22, isoWeekday: 4 });
  });

  it("matches UTC when the zone is UTC", () => {
    const clock = wallClock(new Date("2026-12-18T03:00:00Z"), "UTC");
    assert.deepEqual(clock, { day: "2026-12-18", hour: 3, isoWeekday: 5 });
  });
});

describe("addDays", () => {
  it("crosses month and year ends", () => {
    assert.equal(addDays("2026-12-31", 1), "2027-01-01");
    assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  });
});

describe("startOfDay", () => {
  it("is local midnight, not UTC midnight", () => {
    // Midnight in New York on 18 December is 05:00 UTC.
    assert.equal(
      startOfDay("2026-12-18", "America/New_York").toISOString(),
      "2026-12-18T05:00:00.000Z"
    );
  });

  it("is UTC midnight for UTC", () => {
    assert.equal(
      startOfDay("2026-12-18", "UTC").toISOString(),
      "2026-12-18T00:00:00.000Z"
    );
  });
});

describe("zone validation", () => {
  it("accepts a real zone and falls back to UTC for anything else", () => {
    assert.equal(isValidTimeZone("Africa/Accra"), true);
    assert.equal(zoneOrUtc("Africa/Accra"), "Africa/Accra");
    assert.equal(zoneOrUtc("Not/AZone"), "UTC");
    assert.equal(zoneOrUtc(null), "UTC");
  });
});
