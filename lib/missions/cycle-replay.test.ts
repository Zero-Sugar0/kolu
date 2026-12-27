import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  nextCycleAttempt,
  shouldReplaySavedCycle,
} from "@/lib/missions/cycle-replay";

describe("cycle replay", () => {
  it("replays a finished cycle and does not replay a stall wait", () => {
    assert.equal(shouldReplaySavedCycle({}), true);
    assert.equal(shouldReplaySavedCycle({ retryWaitMinutes: 30 }), false);
    assert.equal(shouldReplaySavedCycle(null), false);
  });

  it("starts a new billing attempt after a stall wait", () => {
    assert.equal(nextCycleAttempt(null), 1);
    assert.equal(nextCycleAttempt({ attempt: 1, retryWaitMinutes: 30 }), 2);
  });
});
