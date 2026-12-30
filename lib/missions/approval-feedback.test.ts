import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  APPROVAL_DECISION_INSTRUCTION,
  approvalDecisionEventSummary,
  describeDecidedApprovals,
  isPermissionOnlyApproval,
} from "@/lib/missions/approval-feedback";

describe("isPermissionOnlyApproval", () => {
  it("treats a request with no tool payload as permission only", () => {
    assert.equal(isPermissionOnlyApproval(null), true);
    assert.equal(isPermissionOnlyApproval({}), true);
    assert.equal(isPermissionOnlyApproval({ toolName: "" }), true);
    assert.equal(isPermissionOnlyApproval({ toolName: "   " }), true);
  });

  it("treats a queued tool action as executable", () => {
    assert.equal(
      isPermissionOnlyApproval({ input: {}, toolName: "callPlace" }),
      false
    );
  });
});

describe("approvalDecisionEventSummary", () => {
  it("includes the approval summary so history names what was approved", () => {
    const text = approvalDecisionEventSummary({
      decision: "approved",
      summary: "Spend up to $0.30 on paid Forge lookups.",
    });
    assert.match(text, /approved by the owner/);
    assert.match(text, /\$0\.30/);
    assert.match(text, /Forge lookups/);
  });

  it("keeps the owner note and still names the approved spend", () => {
    const text = approvalDecisionEventSummary({
      decision: "approved",
      note: "Cap it at $0.20.",
      summary: "Spend up to $0.30 on paid Forge lookups.",
    });
    assert.match(text, /Cap it at \$0\.20/);
    assert.match(text, /\$0\.30/);
  });

  it("truncates a long summary", () => {
    const text = approvalDecisionEventSummary({
      decision: "rejected",
      summary: "x".repeat(400),
    });
    assert.equal(text.length <= 240, true);
    assert.match(text, /rejected by the owner/);
  });
});

describe("describeDecidedApprovals", () => {
  it("lists decided approvals with id, decision, time, summary, reason and note", () => {
    const text = describeDecidedApprovals([
      {
        decidedAt: new Date("2026-12-28T16:44:00.000Z"),
        decisionNote: "Stay within $0.30.",
        id: "4f0d8466-1111-4111-8111-111111111111",
        reason: "Paid Forge lookups are needed after the free calls failed.",
        status: "approved",
        summary: "Spend up to $0.30 on paid Forge lookups.",
      },
      {
        decidedAt: null,
        id: "pending-id",
        status: "pending",
        summary: "Still waiting.",
      },
    ]);
    assert.match(text, /4f0d8466-1111-4111-8111-111111111111/);
    assert.match(text, /approved/);
    assert.match(text, /2026-12-28T16:44:00.000Z/);
    assert.match(text, /\$0\.30/);
    assert.match(text, /Paid Forge lookups/);
    assert.match(text, /Stay within \$0\.30/);
    assert.equal(text.includes("pending-id"), false);
  });

  it("returns empty text when nothing has been decided", () => {
    assert.equal(
      describeDecidedApprovals([
        { id: "a", status: "pending", summary: "Wait." },
      ]),
      ""
    );
  });

  it("tells the model to act on an approval and not to retry a rejection", () => {
    assert.match(APPROVAL_DECISION_INSTRUCTION, /act on it now/);
    assert.match(APPROVAL_DECISION_INSTRUCTION, /do not request it again/);
    assert.match(APPROVAL_DECISION_INSTRUCTION, /must not be retried/);
  });
});
