import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  approvalSummary,
  isHarmlessApproval,
} from "@/lib/missions/approval-copy";

describe("approval copy", () => {
  it("describes a send in plain language", () => {
    assert.match(
      approvalSummary({
        contact: "owner@example.test",
        payload: {},
        toolName: "GMAIL_SEND_EMAIL",
      }),
      /Send a message/
    );
  });

  it("treats reads and owner notices as harmless", () => {
    assert.equal(
      isHarmlessApproval({
        payload: { tools: [{ tool_slug: "GMAIL_FETCH_EMAILS" }] },
        toolName: "COMPOSIO_MULTI_EXECUTE_TOOL",
      }),
      true
    );
    assert.equal(
      isHarmlessApproval({ payload: {}, toolName: "notifyOwner" }),
      true
    );
    assert.equal(
      isHarmlessApproval({ payload: {}, toolName: "GMAIL_SEND_EMAIL" }),
      false
    );
  });
});
