import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MAX_BLOCKED_WAIT_MINUTES,
  minutesUntilRetry,
} from "@/lib/missions/credit-wait";

const NOW = Date.parse("2026-12-13T12:00:00Z");

describe("minutesUntilRetry", () => {
  it("looks daily without a plan (no reset date)", () => {
    assert.equal(minutesUntilRetry(null, NOW), MAX_BLOCKED_WAIT_MINUTES);
    assert.equal(minutesUntilRetry(undefined, NOW), MAX_BLOCKED_WAIT_MINUTES);
  });

  it("waits until a reset that is near", () => {
    assert.equal(minutesUntilRetry("2026-12-13T12:05:00Z", NOW), 5);
  });

  it("rounds a partial minute up", () => {
    assert.equal(minutesUntilRetry("2026-12-13T12:00:30Z", NOW), 1);
  });

  it("caps a far reset at one day, then looks again", () => {
    assert.equal(
      minutesUntilRetry("2027-01-02T12:00:00Z", NOW),
      MAX_BLOCKED_WAIT_MINUTES
    );
  });

  it("never waits less than one minute, even for a past reset", () => {
    assert.equal(minutesUntilRetry("2026-12-13T11:00:00Z", NOW), 1);
  });
});
