import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  enableDecisions,
  mockDecisionTransport,
  resetDecisionTransport,
  restoreEnv,
  snapshotEnv,
} from "@/lib/decisions/test-helpers";
import { isAllowlistedStop, stopCallingIntent } from "./stop-calling";
import { STOP_CALLING_CASES } from "./stop-calling.fixture";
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

  it("never marks a non-allowlisted phrase when Jev is off", async () => {
    process.env.DECISIONS_ENABLED = "0";
    const results = await Promise.all(
      STOP_CALLING_CASES.filter((row) => !isAllowlistedStop(row.phrase)).map(
        async (row) => ({
          intent: await confirmStopCallingIntent(
            row.phrase,
            stopCallingIntent(row.phrase)
          ),
          phrase: row.phrase,
        })
      )
    );
    for (const row of results) {
      assert.notEqual(row.intent, "stop", row.phrase);
    }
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
