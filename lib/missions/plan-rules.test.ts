import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isStalled,
  needsNudge,
  nextStallCount,
  STALL_LIMIT,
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
