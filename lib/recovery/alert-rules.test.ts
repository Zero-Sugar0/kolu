import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { shouldAlertOwner } from "@/lib/recovery/alert-rules";

const quiet = { endHour: 7, startHour: 21, timeZone: "UTC" };

describe("shouldAlertOwner", () => {
  it("holds non-critical alerts during quiet hours", () => {
    assert.equal(
      shouldAlertOwner({
        critical: false,
        noticesSentLastHour: 0,
        now: new Date("2026-12-25T22:00:00Z"),
        quietHours: quiet,
      }),
      false
    );
  });

  it("still surfaces critical failures during quiet hours", () => {
    assert.equal(
      shouldAlertOwner({
        critical: true,
        noticesSentLastHour: 0,
        now: new Date("2026-12-25T22:00:00Z"),
        quietHours: quiet,
      }),
      true
    );
  });

  it("respects the hourly cap", () => {
    assert.equal(
      shouldAlertOwner({
        critical: false,
        noticesSentLastHour: 6,
        now: new Date("2026-12-25T12:00:00Z"),
        quietHours: null,
      }),
      false
    );
  });
});
