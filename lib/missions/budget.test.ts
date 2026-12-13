import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CYCLE_STEP_ALLOWANCE,
  DEFAULT_STEP_BUDGET,
  MAX_APPROVALS_PER_CYCLE,
  resolveStepBudget,
} from "@/lib/missions/budget";

describe("resolveStepBudget", () => {
  it("uses the default when unset or not a number", () => {
    assert.equal(resolveStepBudget(undefined), DEFAULT_STEP_BUDGET);
    assert.equal(resolveStepBudget(""), DEFAULT_STEP_BUDGET);
    assert.equal(resolveStepBudget("abc"), DEFAULT_STEP_BUDGET);
  });

  it("accepts a lower value for staging", () => {
    assert.equal(resolveStepBudget("30"), 30);
  });

  it("never allows a budget that lets one cycle pass the platform limit", () => {
    const budget = resolveStepBudget("99999");
    assert.ok(budget + CYCLE_STEP_ALLOWANCE < 1000);
  });

  it("keeps a minimum so a run always makes progress", () => {
    assert.equal(resolveStepBudget("1"), 20);
  });
});

describe("approval cap", () => {
  it("leaves room for the cap inside one cycle's allowance", () => {
    assert.ok(CYCLE_STEP_ALLOWANCE >= MAX_APPROVALS_PER_CYCLE * 5);
  });
});
