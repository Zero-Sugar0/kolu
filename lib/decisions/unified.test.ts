import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { setApprovalModeForTests } from "@/lib/decisions/approval-mode";
import {
  enableDecisions,
  mockDecisionTransport,
  resetDecisionTransport,
  restoreEnv,
  snapshotEnv,
} from "@/lib/decisions/test-helpers";
import { unifiedApprovalDecision } from "@/lib/decisions/unified";

const saved = snapshotEnv();

function answers(safe: number, harm: number, injection = 0.01) {
  return (body: unknown) => {
    const { questions } = body as { questions: { name: string }[] };
    if (questions.some((question) => question.name === "injection")) {
      return {
        answers: [
          { name: "injection", probability: injection, type: "predicate" },
        ],
      };
    }
    return {
      answers: [
        { name: "matches_request", probability: safe, type: "predicate" },
        { name: "safe", probability: safe, type: "predicate" },
        { name: "harm", probability: harm, type: "predicate" },
      ],
    };
  };
}

describe("unified approval modes", () => {
  beforeEach(() => {
    enableDecisions();
  });

  afterEach(() => {
    resetDecisionTransport();
    restoreEnv(saved);
    setApprovalModeForTests(null);
  });

  it("always_ask still refuses a payment", async () => {
    mockDecisionTransport(answers(0.99, 0.01));
    const result = await unifiedApprovalDecision({
      name: "STRIPE_CREATE_REFUND",
      payload: { amount: 20 },
      userId: "user-1",
    });
    // loadApprovalMode falls back to always_ask without a database row.
    assert.equal(result.allow, false);
  });

  it("lets reads and sends run without asking", async () => {
    const read = await unifiedApprovalDecision({
      name: "GMAIL_FETCH_EMAILS",
      payload: {},
      userId: "user-1",
    });
    const send = await unifiedApprovalDecision({
      name: "GMAIL_SEND_EMAIL",
      payload: { to: "a@b.co" },
      userId: "user-1",
    });
    assert.equal(read.allow, true);
    assert.equal(send.allow, true);
  });

  it("auto allows a payment and a Composio write when injection is clear", async () => {
    setApprovalModeForTests("auto");
    mockDecisionTransport(() => ({
      answers: [{ name: "injection", probability: 0.01, type: "predicate" }],
    }));
    const payment = await unifiedApprovalDecision({
      action: "pay",
      name: "STRIPE_CREATE_REFUND",
      payload: { amount: 20 },
      userId: "user-1",
      userRequest: "refund the order",
    });
    const send = await unifiedApprovalDecision({
      action: "send_outreach",
      name: "GMAIL_SEND_EMAIL",
      payload: { to: "a@b.co" },
      userId: "user-1",
      userRequest: "send the invoice",
    });
    assert.equal(payment.allow, true);
    assert.equal(send.allow, true);
  });

  it("approve_for_me still asks before a payment", async () => {
    setApprovalModeForTests("approve_for_me");
    mockDecisionTransport(answers(0.99, 0.01));
    const result = await unifiedApprovalDecision({
      action: "pay",
      name: "STRIPE_CREATE_REFUND",
      userId: "user-1",
      userRequest: "refund the order",
    });
    assert.equal(result.allow, false);
  });
});
