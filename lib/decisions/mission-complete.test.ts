import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { checkMissionComplete } from "./mission-complete";
import {
  enableDecisions,
  mockDecisionTransport,
  resetDecisionTransport,
  restoreEnv,
  snapshotEnv,
} from "./test-helpers";

const saved = snapshotEnv();

describe("mission completion check", () => {
  beforeEach(() => {
    enableDecisions();
  });

  afterEach(() => {
    resetDecisionTransport();
    restoreEnv(saved);
  });

  it("keeps the mission working when Jev is not confident", async () => {
    mockDecisionTransport(() => ({
      answers: [{ name: "complete", probability: 0.4, type: "predicate" }],
    }));
    const verdict = await checkMissionComplete({
      goal: "Send the recap",
      history: "Drafted the recap.",
      plan: "1. [done] Draft",
      rejectCount: 0,
      summary: "Drafted only.",
    });
    assert.equal(verdict.allow, false);
    assert.match(verdict.reason, /not confident/);
  });

  it("allows finish after repeated unconfident checks", async () => {
    const { calls } = mockDecisionTransport(() => ({
      answers: [{ name: "complete", probability: 0.1, type: "predicate" }],
    }));
    const verdict = await checkMissionComplete({
      goal: "Send the recap",
      history: "",
      plan: "",
      rejectCount: 3,
      summary: "Tried.",
    });
    assert.equal(verdict.allow, true);
    assert.equal(calls.length, 0);
  });
});
