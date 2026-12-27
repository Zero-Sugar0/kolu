import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  cycleMadeProgress,
  isStalled,
  needsNudge,
  nextStallCount,
  STALL_LIMIT,
  STALL_RETRY_BASE_MINUTES,
  STALL_RETRY_LIMIT,
  stallRetryWait,
  validatePlanSteps,
} from "@/lib/missions/plan-rules";

describe("validatePlanSteps", () => {
  it("accepts a plan that fits the cycles left", () => {
    assert.equal(validatePlanSteps(["Gather data", "Write the log"], 3), null);
  });

  it("rejects a plan with more steps than cycles", () => {
    const error = validatePlanSteps(
      ["a step", "b step", "c step", "d step", "e step"],
      3
    );
    assert.match(error ?? "", /5 steps but only 3 cycle/);
  });

  it("rejects an empty plan and repeated steps", () => {
    assert.match(validatePlanSteps([], 3) ?? "", /at least one step/);
    assert.match(
      validatePlanSteps(["Write the log", "write  the LOG"], 3) ?? "",
      /same thing/
    );
  });
});

describe("needsNudge", () => {
  it("asks for progress only when steps are open and nothing advanced or finished", () => {
    assert.equal(
      needsNudge({ advanced: false, done: false, openSteps: 2 }),
      true
    );
    assert.equal(
      needsNudge({ advanced: true, done: false, openSteps: 2 }),
      false
    );
    assert.equal(
      needsNudge({ advanced: false, done: true, openSteps: 0 }),
      false
    );
  });

  it("does not nudge a cycle that queued an approval", () => {
    assert.equal(
      needsNudge({
        advanced: false,
        done: false,
        openSteps: 2,
        queuedApprovals: 1,
      }),
      false
    );
  });
});

describe("cycleMadeProgress", () => {
  it("treats a queued approval as progress", () => {
    assert.equal(
      cycleMadeProgress({
        advanced: false,
        done: false,
        queuedApprovals: 1,
      }),
      true
    );
    assert.equal(
      cycleMadeProgress({
        advanced: false,
        done: false,
        queuedApprovals: 0,
      }),
      false
    );
  });
});

describe("stall count", () => {
  it("resets on progress and escalates after the limit", () => {
    let count = 0;
    count = nextStallCount(count, false);
    assert.equal(isStalled(count), false);
    count = nextStallCount(count, false);
    assert.equal(count, STALL_LIMIT);
    assert.equal(isStalled(count), true);
    assert.equal(nextStallCount(count, true), 0);
  });
});

describe("retrying a stalled plan before the mission fails", () => {
  it("waits longer for each retry, starting from the base wait", () => {
    assert.equal(stallRetryWait(0), STALL_RETRY_BASE_MINUTES);
    assert.equal(stallRetryWait(1), STALL_RETRY_BASE_MINUTES * 2);
  });

  it("stops retrying once the retry limit is used, so the mission fails as before", () => {
    assert.equal(stallRetryWait(STALL_RETRY_LIMIT), null);
    assert.equal(stallRetryWait(STALL_RETRY_LIMIT + 1), null);
  });
});
