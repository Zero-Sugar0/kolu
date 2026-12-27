import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CYCLE_TIME_BUDGET_MS,
  canRunNudge,
  NUDGE_MIN_REMAINING_MS,
  remainingCycleMs,
} from "@/lib/missions/cycle-budget";

describe("cycle time budget", () => {
  it("gives the nudge only the time left in the cycle", () => {
    const started = 1_000_000;
    assert.equal(
      remainingCycleMs(started, started + 180_000),
      CYCLE_TIME_BUDGET_MS - 180_000
    );
    assert.equal(remainingCycleMs(started, started + CYCLE_TIME_BUDGET_MS), 0);
  });

  it("skips the nudge when too little time remains", () => {
    assert.equal(canRunNudge(NUDGE_MIN_REMAINING_MS), true);
    assert.equal(canRunNudge(NUDGE_MIN_REMAINING_MS - 1), false);
  });
});
