import assert from "node:assert/strict";
import { test } from "node:test";
import { addCalendarDaysInZone } from "./time";

test("adds a local calendar day across spring-forward without shifting wall time", () => {
  const result = addCalendarDaysInZone(
    new Date("2026-03-07T14:30:00.000Z"),
    1,
    "America/New_York"
  );
  assert.equal(result.toISOString(), "2026-03-08T13:30:00.000Z");
});

test("adds a local calendar day across fall-back without shifting wall time", () => {
  const result = addCalendarDaysInZone(
    new Date("2026-10-31T13:30:00.000Z"),
    1,
    "America/New_York"
  );
  assert.equal(result.toISOString(), "2026-11-01T14:30:00.000Z");
});

test("moves a nonexistent spring-forward wall time forward by the DST gap", () => {
  const result = addCalendarDaysInZone(
    new Date("2026-03-07T07:30:00.000Z"),
    1,
    "America/New_York"
  );
  assert.equal(result.toISOString(), "2026-03-08T07:30:00.000Z");
});

test("chooses the earlier instant for an ambiguous fall-back wall time", () => {
  const result = addCalendarDaysInZone(
    new Date("2026-10-31T05:30:00.000Z"),
    1,
    "America/New_York"
  );
  assert.equal(result.toISOString(), "2026-11-01T05:30:00.000Z");
});
