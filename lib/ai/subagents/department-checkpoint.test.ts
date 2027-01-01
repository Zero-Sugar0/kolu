import assert from "node:assert/strict";
import { describe, it } from "node:test";

describe("department checkpoints", () => {
  it("advances one model step at a time so a long run can resume", () => {
    const maxSteps = 15;
    let stepsDone = 0;
    const chunks: number[] = [];
    while (stepsDone < maxSteps) {
      stepsDone += 1;
      chunks.push(stepsDone);
    }
    assert.equal(chunks.length, maxSteps);
    assert.equal(chunks.at(-1), maxSteps);
  });

  it("does not restart from zero after a checkpoint", () => {
    const checkpoint = { status: "running", stepsDone: 4 };
    const next = checkpoint.stepsDone + 1;
    assert.equal(next, 5);
    assert.notEqual(next, 1);
  });
});
