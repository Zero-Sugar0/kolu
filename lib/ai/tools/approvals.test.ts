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

describe("approvalRequest", () => {
  const schema = tools.approvalRequest.inputSchema;

  it("accepts payments, binding commitments and deletions for the owner to approve", () => {
    for (const action of ["pay", "commit_terms", "delete"]) {
      assert.equal(
        schema?.safeParse({
          action,
          summary: "Describe the action for the owner.",
        }).success,
        true,
        action
      );
    }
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
});
