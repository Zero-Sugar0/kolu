import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { approvalAttentionHref } from "@/lib/dashboard/approval-href";

describe("approval attention links", () => {
  it("sends knowledge proposals to the Answers tab", () => {
    assert.equal(
      approvalAttentionHref({
        action: "knowledge_update",
        missionId: null,
      }),
      "/workbook?tab=knowledge"
    );
  });

  it("sends a mission approval to that mission", () => {
    assert.equal(
      approvalAttentionHref({
        action: "send_email",
        missionId: "mission-1",
      }),
      "/missions/mission-1"
    );
  });
});
