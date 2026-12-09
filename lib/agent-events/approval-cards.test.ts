import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  eventApprovalParts,
  isEventApproval,
} from "@/lib/agent-events/approval-cards";

const chatId = "22222222-2222-4222-8222-222222222222";

describe("event approval cards", () => {
  it("shows only approvals queued by an event in this chat", () => {
    const fromEvent = {
      id: "a1",
      missionId: null,
      payload: { chatId, input: {}, toolName: "STRIPE_CREATE_REFUND" },
      summary: "STRIPE_CREATE_REFUND",
    };
    assert.equal(isEventApproval(fromEvent, chatId), true);
    assert.equal(
      isEventApproval(fromEvent, "33333333-3333-4333-8333-333333333333"),
      false
    );
    assert.equal(
      isEventApproval({ ...fromEvent, missionId: "m1" }, chatId),
      false
    );
    // An approval the chat agent asked for has no tool payload, so it already has a card.
    assert.equal(
      isEventApproval({ ...fromEvent, payload: { action: "pay" } }, chatId),
      false
    );
  });

  it("builds approval-request parts that the chat card renders", () => {
    const [part] = eventApprovalParts([
      { id: "a1", missionId: null, payload: null, summary: "Refund 40" },
    ]);
    assert.deepEqual(part, {
      input: { summary: "Refund 40" },
      output: { approvalId: "a1", status: "pending" },
      state: "output-available",
      toolCallId: "a1",
      type: "tool-approvalRequest",
    });
  });
});
