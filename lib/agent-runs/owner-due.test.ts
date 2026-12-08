import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  dueKinds,
  isSuspended,
  MAX_CONSECUTIVE_FAILURES,
} from "@/lib/agent-runs/owner-due";

const now = new Date("2026-12-06T08:30:00Z");
const everythingOff = {
  checkInFrequency: "off",
  digestFrequency: "off",
  lastCheckInAt: null,
  lastDailyCheckAt: null,
  lastDigestAt: null,
  timeZone: "UTC",
};

describe("dueKinds", () => {
  it("is due for nothing while everything is off", () => {
    assert.deepEqual(dueKinds(everythingOff, now), {
      checkIn: false,
      digest: false,
      morning: false,
    });
  });

  it("is due for the morning review only when checkInFrequency is daily", () => {
    assert.equal(
      dueKinds({ ...everythingOff, checkInFrequency: "daily" }, now).morning,
      true
    );
    assert.equal(
      dueKinds({ ...everythingOff, checkInFrequency: "every-4-hours" }, now)
        .morning,
      false
    );
  });
});

describe("isSuspended", () => {
  const failedJustNow = new Date(now.getTime() - 60_000);

  it("is not suspended below the failure limit", () => {
    assert.equal(
      isSuspended({
        failedAt: failedJustNow,
        failures: MAX_CONSECUTIVE_FAILURES - 1,
        now,
      }),
      false
    );
  });

  it("is suspended at the limit, for a day", () => {
    assert.equal(
      isSuspended({
        failedAt: failedJustNow,
        failures: MAX_CONSECUTIVE_FAILURES,
        now,
      }),
      true
    );
    const twoDaysLater = new Date(now.getTime() + 2 * 24 * 3_600_000);
    assert.equal(
      isSuspended({
        failedAt: failedJustNow,
        failures: MAX_CONSECUTIVE_FAILURES,
        now: twoDaysLater,
      }),
      false
    );
  });
});
