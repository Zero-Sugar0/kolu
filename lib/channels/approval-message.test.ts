import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  approvalActionId,
  canDecideFromChannel,
  decisionReply,
  parseApprovalAction,
} from "@/lib/channels/approval-message";

const ID = "9f1c2e4a-7b3d-4e5f-8a6b-0c1d2e3f4a5b";

describe("approval button ids", () => {
  it("round-trips an approve and a decline", () => {
    assert.deepEqual(parseApprovalAction(approvalActionId("approved", ID)), {
      approvalId: ID,
      decision: "approved",
    });
    assert.deepEqual(parseApprovalAction(approvalActionId("rejected", ID)), {
      approvalId: ID,
      decision: "rejected",
    });
  });

  it("ignores any other button, and malformed ids", () => {
    assert.equal(parseApprovalAction("cancel"), null);
    assert.equal(parseApprovalAction("approval:approve:"), null);
    assert.equal(parseApprovalAction("approval:approve:../../etc"), null);
    assert.equal(parseApprovalAction(`approval:delete:${ID}`), null);
  });
});

describe("who may decide from a channel", () => {
  it("allows only the linked owner", () => {
    assert.equal(canDecideFromChannel("user-1", "user-1"), true);
    assert.equal(canDecideFromChannel("user-2", "user-1"), false);
    assert.equal(canDecideFromChannel(null, "user-1"), false);
  });
});

describe("the reply after a decision", () => {
  it("says what happened, once", () => {
    assert.equal(
      decisionReply({
        carriedOut: true,
        decision: "approved",
        kind: "decided",
      }),
      "Approved. Carried out."
    );
    assert.equal(
      decisionReply({ decision: "rejected", kind: "decided" }),
      "Declined."
    );
    assert.equal(
      decisionReply({
        carriedOut: false,
        decision: "approved",
        kind: "decided",
        note: "Approved, added a task for you to send it to Pat. Nothing was sent automatically.",
      }),
      "Approved. Added a task for you to send it."
    );
    assert.match(
      decisionReply({ kind: "already-decided", status: "approved" }),
      /already decided/
    );
    assert.match(
      decisionReply({ kind: "not-owner" }),
      /Only the account owner/
    );
  });
});
