import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SHARED_AGENT_DOCTRINE } from "@/lib/ai/doctrine";
import {
  APPROVAL_MODE_COPY,
  APPROVAL_MODE_DOCTRINE,
  actionNeedsApprovalMode,
} from "@/lib/decisions/approval-policy";

describe("approval policy source of truth", () => {
  it("gates payments, deletions, calls, meetings, and outbound sends", () => {
    for (const action of [
      "pay",
      "delete",
      "place_call",
      "join_meeting",
      "send_outreach",
      "send_followup",
    ] as const) {
      assert.equal(actionNeedsApprovalMode(action), true, action);
    }
    assert.equal(actionNeedsApprovalMode("research"), false);
    assert.equal(actionNeedsApprovalMode("draft"), false);
  });

  it("describes the three modes in the shared copy and doctrine", () => {
    assert.match(APPROVAL_MODE_COPY.always_ask.description, /outbound email/);
    assert.match(APPROVAL_MODE_COPY.approve_for_me.description, /Critical/);
    assert.match(APPROVAL_MODE_COPY.auto.description, /uncertain/);
    assert.match(APPROVAL_MODE_DOCTRINE, /Always ask/);
    assert.match(
      SHARED_AGENT_DOCTRINE,
      /Always ask: each of those actions waits/
    );
    assert.match(SHARED_AGENT_DOCTRINE, /Approve for me/);
    assert.match(SHARED_AGENT_DOCTRINE, /Auto:/);
  });
});
