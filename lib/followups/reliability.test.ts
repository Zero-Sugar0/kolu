import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { unconfirmedSteps } from "@/lib/followups/lease";

// A step that throws is unmarked, so the retry can run it. A crash leaves it
// started and unfinished, which still needs a check.
export function startedAfterThrow(started: number[], index: number): number[] {
  return started.filter((step) => step !== index);
}

describe("failing step retry", () => {
  it("does not treat a thrown step as unconfirmed", () => {
    const started = startedAfterThrow([0, 1], 1);
    assert.deepEqual(unconfirmedSteps(started, [0]), []);
  });

  it("still reports a crash that left a step started", () => {
    assert.deepEqual(unconfirmedSteps([0, 1], [0]), [1]);
  });
});
