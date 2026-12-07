import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DAILY_CHECK_LOCAL_HOUR,
  isDueForDailyCheck,
  localHour,
} from "@/lib/agent-runs/daily-rules";

// 06:30 UTC is 08:30 in Accra (UTC+0) and 01:30 in Los Angeles (UTC-8 in December).
const eightThirtyAccra = new Date("2026-12-06T08:30:00Z");

describe("localHour", () => {
  it("reads the hour in the owner's time zone", () => {
    assert.equal(localHour(eightThirtyAccra, "UTC"), 8);
    assert.equal(localHour(eightThirtyAccra, "America/Los_Angeles"), 0);
  });
});

describe("isDueForDailyCheck", () => {
  it("is due at the check hour when it has never run", () => {
    assert.equal(
      isDueForDailyCheck({
        lastRunAt: null,
        now: eightThirtyAccra,
        timeZone: "UTC",
      }),
      true
    );
  });

  it("is not due at any other hour", () => {
    assert.equal(
      isDueForDailyCheck({
        lastRunAt: null,
        now: new Date("2026-12-06T10:00:00Z"),
        timeZone: "UTC",
      }),
      false
    );
  });

  it("does not run twice in one day", () => {
    const earlier = new Date(eightThirtyAccra.getTime() - 2 * 3_600_000);
    assert.equal(
      isDueForDailyCheck({
        lastRunAt: earlier,
        now: eightThirtyAccra,
        timeZone: "UTC",
      }),
      false
    );
    const yesterday = new Date(eightThirtyAccra.getTime() - 24 * 3_600_000);
    assert.equal(
      isDueForDailyCheck({
        lastRunAt: yesterday,
        now: eightThirtyAccra,
        timeZone: "UTC",
      }),
      true
    );
  });

  it("uses the check hour constant", () => {
    assert.equal(DAILY_CHECK_LOCAL_HOUR, 8);
  });
});
