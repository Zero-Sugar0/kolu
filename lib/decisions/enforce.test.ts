import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { shouldHoldForSafety } from "@/lib/decisions/enforce";
import {
  enableDecisions,
  mockDecisionFailure,
  mockDecisionTransport,
  resetDecisionTransport,
  restoreEnv,
  snapshotEnv,
} from "@/lib/decisions/test-helpers";

const saved = snapshotEnv();

describe("background safety hold", () => {
  beforeEach(() => {
    enableDecisions();
  });

  afterEach(() => {
    resetDecisionTransport();
    restoreEnv(saved);
  });

  it("holds a send when injection is blocked", async () => {
    mockDecisionTransport(() => ({
      answers: [{ name: "injection", probability: 0.99, type: "predicate" }],
    }));
    assert.equal(
      await shouldHoldForSafety({
        action: "send_outreach",
        name: "GMAIL_SEND_EMAIL",
        payload: { to: "a@b.co" },
        userId: "user-1",
      }),
      true
    );
  });

  it("holds a send when the check is uncertain", async () => {
    mockDecisionFailure(new Error("timeout"));
    assert.equal(
      await shouldHoldForSafety({
        action: "send_outreach",
        name: "SLACK_SEND_MESSAGE",
        payload: { text: "Ready." },
        userId: "user-1",
      }),
      true
    );
  });

  it("lets a read continue when the check is uncertain", async () => {
    mockDecisionFailure(new Error("timeout"));
    assert.equal(
      await shouldHoldForSafety({
        action: "research",
        name: "GMAIL_FETCH_EMAILS",
        payload: {},
        userId: "user-1",
      }),
      false
    );
  });
});
