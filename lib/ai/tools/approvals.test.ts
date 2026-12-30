import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createApprovalTools } from "@/lib/ai/tools/approvals";

type ToolLike = {
  inputSchema?: { safeParse: (v: unknown) => { success: boolean } };
};
const tools = createApprovalTools("user-test") as unknown as Record<
  string,
  ToolLike
>;
const missionTools = createApprovalTools(
  "user-test",
  "mission-test"
) as unknown as Record<string, ToolLike>;

describe("approvalRequest", () => {
  const schema = tools.approvalRequest.inputSchema;

  it("accepts payments, binding commitments and deletions for the owner to approve", () => {
    for (const action of ["pay", "commit_terms", "delete"]) {
      assert.equal(
        schema?.safeParse({
          action,
          reason: "The owner has to approve this before it happens.",
          summary: "Describe the action for the owner.",
        }).success,
        true,
        action
      );
    }
  });

  it("accepts the action that matches the work, including a send or a call", () => {
    for (const action of ["send_outreach", "place_call", "draft"]) {
      assert.equal(
        schema?.safeParse({
          action,
          reason: "The owner has to approve this before it happens.",
          summary: "Describe the action for the owner.",
          toolName: "GMAIL_REPLY_TO_THREAD",
        }).success,
        true,
        action
      );
    }
  });

  it("refuses an approval with no reason", () => {
    assert.equal(
      schema?.safeParse({
        action: "pay",
        summary: "Pay the invoice for the design work.",
      }).success,
      false
    );
  });

  it("refuses an unknown action", () => {
    assert.equal(
      schema?.safeParse({
        action: "wipe",
        summary: "Not a real action at all.",
      }).success,
      false
    );
  });

  it("keeps the same request schema when the tools are scoped to a mission", () => {
    assert.equal(
      missionTools.approvalRequest.inputSchema?.safeParse({
        action: "pay",
        reason: "The owner has to approve this before it happens.",
        summary: "Spend up to $0.30 on paid Forge lookups.",
      }).success,
      true
    );
  });
});
