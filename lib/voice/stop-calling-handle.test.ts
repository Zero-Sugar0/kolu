import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  enableDecisions,
  mockDecisionTransport,
  resetDecisionTransport,
  restoreEnv,
  snapshotEnv,
} from "@/lib/decisions/test-helpers";
import { confirmStopCallingIntent } from "./stop-calling-handle";

const saved = snapshotEnv();

describe("stop-calling Jev confirmation", () => {
  beforeEach(() => {
    enableDecisions();
  });

  afterEach(() => {
    resetDecisionTransport();
    restoreEnv(saved);
  });

  it("never lets Jev turn a clear none into a stop", async () => {
    const { calls } = mockDecisionTransport(() => ({
      answers: [{ name: "stop_calling", probability: 0.99, type: "predicate" }],
    }));
    assert.equal(
      await confirmStopCallingIntent("Stop calling me names.", "none"),
      "none"
    );
    assert.equal(
      await confirmStopCallingIntent("Don't call me names.", "none"),
      "none"
    );
    assert.equal(calls.length, 0);
  });

  it("lets Jev confirm an unclear phrase", async () => {
    mockDecisionTransport(() => ({
      answers: [{ name: "stop_calling", probability: 0.91, type: "predicate" }],
    }));
    assert.equal(
      await confirmStopCallingIntent("Please remove me.", "confirm"),
      "stop"
    );
  });
});
