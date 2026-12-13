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

  it("accepts payments and binding commitments", () => {
    for (const action of ["pay", "commit_terms"]) {
      assert.equal(
        schema?.safeParse({
          action,
          summary: "Pay the supplier invoice for March.",
        }).success,
        true,
        action
      );
    }
  });

  it("refuses to ask for a deletion", () => {
    assert.equal(
      schema?.safeParse({
        action: "delete",
        summary: "Delete the old client emails.",
      }).success,
      false
    );
  });
});
