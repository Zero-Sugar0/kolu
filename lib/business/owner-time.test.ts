import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveOwnerTime } from "@/lib/business/owner-time";

test("wall-clock time with no saved zone is refused, not read as UTC", () => {
  const result = resolveOwnerTime("2027-01-05 09:00", undefined);
  assert.equal(result.code, "no_zone");
  assert.equal(result.date, undefined);
});

test("date-only value with no saved zone is refused", () => {
  assert.equal(resolveOwnerTime("2027-01-05", undefined).code, "no_zone");
});

test("a time with an explicit offset is exact without a saved zone", () => {
  const result = resolveOwnerTime("2027-01-05T09:00:00+02:00", undefined);
  assert.equal(result.date?.toISOString(), "2027-01-05T07:00:00.000Z");
});

test("a wall-clock time is read in the owner's zone", () => {
  const result = resolveOwnerTime("2027-01-05T09:00:00", "America/New_York");
  assert.equal(result.date?.toISOString(), "2027-01-05T14:00:00.000Z");
});

test("an unreadable value is reported as invalid", () => {
  const result = resolveOwnerTime("next tuesday-ish", "UTC");
  assert.equal(result.code, "invalid");
});
