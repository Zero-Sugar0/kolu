import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DAILY_CHECK_LOCAL_HOUR,
  DAILY_CHECK_TOOL_NAMES,
  isDailyCheckTool,
  isDueForDailyCheck,
  localHour,
  MAX_OVERDUE_IN_REVIEW,
  overdueForReview,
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

  it("is not due before the check hour", () => {
    assert.equal(
      isDueForDailyCheck({
        lastRunAt: null,
        now: new Date("2026-12-06T07:00:00Z"),
        timeZone: "UTC",
      }),
      false
    );
  });

  it("stays due after 08:00 until it has run", () => {
    assert.equal(
      isDueForDailyCheck({
        lastRunAt: null,
        now: new Date("2026-12-06T10:00:00Z"),
        timeZone: "UTC",
      }),
      true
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

describe("daily check tools", () => {
  it("allows only the safe morning actions", () => {
    assert.deepEqual(DAILY_CHECK_TOOL_NAMES, [
      "approvalRequest",
      "listTasks",
      "notifyOwner",
      "updateTask",
      "writeMemoryFile",
    ]);
    assert.equal(isDailyCheckTool("callPlace"), false);
    assert.equal(isDailyCheckTool("meetingJoin"), false);
    assert.equal(isDailyCheckTool("reachRun"), false);
    assert.equal(isDailyCheckTool("updateTask"), true);
  });
});

describe("overdueForReview", () => {
  it("lists everything when there are few overdue tasks", () => {
    const review = overdueForReview(["a", "b"]);
    assert.deepEqual(review.listed, ["a", "b"]);
    assert.equal(review.hidden, 0);
  });

  it("lists the first 20 and counts the rest, so none are silently dropped", () => {
    const tasks = Array.from({ length: 35 }, (_, i) => i);
    const review = overdueForReview(tasks);
    assert.equal(review.listed.length, MAX_OVERDUE_IN_REVIEW);
    assert.equal(review.listed[0], 0);
    assert.equal(review.hidden, 15);
    assert.equal(review.listed.length + review.hidden, tasks.length);
  });
});
