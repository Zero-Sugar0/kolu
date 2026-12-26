import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { evaluateApprovalGate } from "./approval-gate";
import {
  enableDecisions,
  mockDecisionFailure,
  mockDecisionTransport,
  resetDecisionTransport,
  restoreEnv,
  snapshotEnv,
} from "./test-helpers";

const saved = snapshotEnv();

function safeAnswers(safe: number, harm: number, matches = safe) {
  return (body: unknown) => {
    const { questions } = body as { questions: { name: string }[] };
    if (questions.some((question) => question.name === "injection")) {
      return {
        answers: [{ name: "injection", probability: 0.01, type: "predicate" }],
      };
    }
    return {
      answers: [
        { name: "matches_request", probability: matches, type: "predicate" },
        { name: "safe", probability: safe, type: "predicate" },
        { name: "harm", probability: harm, type: "predicate" },
      ],
    };
  };
}

describe("approval gate", () => {
  beforeEach(() => {
    enableDecisions();
  });

  afterEach(() => {
    resetDecisionTransport();
    restoreEnv(saved);
  });

  it("makes zero calls when decisions are off", async () => {
    process.env.DECISIONS_ENABLED = "0";
    const { calls } = mockDecisionTransport(() => ({ answers: [] }));
    const result = await evaluateApprovalGate({
      approvalMode: "approve_for_me",
      name: "HUBSPOT_UPDATE_CONTACT",
      payload: { email: "a@b.co" },
      userId: "user-1",
      userRequest: "update the contact email",
    });
    assert.equal(result.autoApprove, false);
    assert.equal(calls.length, 0);
  });

  it("keeps always_ask on the human path", async () => {
    const { calls } = mockDecisionTransport(safeAnswers(0.99, 0.01));
    const result = await evaluateApprovalGate({
      approvalMode: "always_ask",
      name: "HUBSPOT_UPDATE_CONTACT",
      userId: "user-1",
    });
    assert.equal(result.autoApprove, false);
    assert.equal(calls.length, 0);
  });

  it("never lets a 0.99 safe score override the critical blocklist", async () => {
    mockDecisionTransport(safeAnswers(0.99, 0.0));
    const result = await evaluateApprovalGate({
      action: "delete",
      approvalMode: "approve_for_me",
      name: "GMAIL_DELETE_THREAD",
      userId: "user-1",
      userRequest: "delete that thread",
    });
    assert.equal(result.autoApprove, false);
    assert.match(result.reason, /wait for the owner/i);
  });

  it("auto-approves a routine action at the safe threshold", async () => {
    mockDecisionTransport(safeAnswers(0.95, 0.05));
    const result = await evaluateApprovalGate({
      action: "knowledge_update",
      approvalMode: "approve_for_me",
      name: "HUBSPOT_UPDATE_CONTACT",
      payload: { email: "a@b.co" },
      userId: "user-1",
      userRequest: "update the contact email",
    });
    assert.equal(result.autoApprove, true);
  });

  it("asks the owner just below the safe threshold or above the risk max", async () => {
    mockDecisionTransport(safeAnswers(0.949, 0.05));
    const lowSafe = await evaluateApprovalGate({
      action: "knowledge_update",
      approvalMode: "approve_for_me",
      name: "HUBSPOT_UPDATE_CONTACT",
      userId: "user-1",
    });
    assert.equal(lowSafe.autoApprove, false);

    mockDecisionTransport(safeAnswers(0.99, 0.051));
    const highHarm = await evaluateApprovalGate({
      action: "knowledge_update",
      approvalMode: "approve_for_me",
      name: "HUBSPOT_UPDATE_CONTACT",
      userId: "user-1",
    });
    assert.equal(highHarm.autoApprove, false);
  });

  it("fails closed and asks the owner when Jev times out", async () => {
    mockDecisionFailure(new Error("timeout"));
    const result = await evaluateApprovalGate({
      action: "knowledge_update",
      approvalMode: "approve_for_me",
      name: "HUBSPOT_UPDATE_CONTACT",
      userId: "user-1",
    });
    assert.equal(result.autoApprove, false);
  });

  it("auto-approves in auto mode when the injection guard is clear", async () => {
    mockDecisionTransport(() => ({
      answers: [{ name: "injection", probability: 0.01, type: "predicate" }],
    }));
    const result = await evaluateApprovalGate({
      action: "pay",
      approvalMode: "auto",
      name: "STRIPE_CREATE_REFUND",
      userId: "user-1",
    });
    assert.equal(result.autoApprove, true);
  });

  it("does not auto-approve in auto mode when injection is detected", async () => {
    mockDecisionTransport(() => ({
      answers: [{ name: "injection", probability: 0.99, type: "predicate" }],
    }));
    const result = await evaluateApprovalGate({
      action: "send_outreach",
      approvalMode: "auto",
      name: "GMAIL_SEND_EMAIL",
      userId: "user-1",
    });
    assert.equal(result.autoApprove, false);
  });

  it("does not enforce auto-approval in shadow mode", async () => {
    process.env.DECISIONS_SHADOW_MODE = "1";
    mockDecisionTransport(safeAnswers(0.99, 0.01));
    const approveForMe = await evaluateApprovalGate({
      action: "knowledge_update",
      approvalMode: "approve_for_me",
      name: "HUBSPOT_UPDATE_CONTACT",
      userId: "user-1",
    });
    assert.equal(approveForMe.autoApprove, false);

    const auto = await evaluateApprovalGate({
      action: "knowledge_update",
      approvalMode: "auto",
      name: "HUBSPOT_UPDATE_CONTACT",
      userId: "user-1",
    });
    assert.equal(auto.autoApprove, false);
  });
});
