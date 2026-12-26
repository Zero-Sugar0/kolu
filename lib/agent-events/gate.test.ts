import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { eventToolDecision } from "@/lib/agent-events/gate";

describe("event tool decisions", () => {
  it("queues payments and deletions for the owner", () => {
    assert.equal(
      eventToolDecision("STRIPE_CREATE_REFUND", {}).decision,
      "queue"
    );
    assert.equal(
      eventToolDecision("GMAIL_DELETE_THREAD", {}).decision,
      "queue"
    );
  });

  it("asks before routine outreach and record updates by default", () => {
    assert.equal(
      eventToolDecision("GMAIL_SEND_EMAIL", { to: "a@b.co" }).decision,
      "queue"
    );
    assert.equal(
      eventToolDecision("HUBSPOT_UPDATE_CONTACT", { id: "1" }).decision,
      "queue"
    );
  });

  it("queues native calls and meeting joins", () => {
    assert.equal(eventToolDecision("callPlace", {}).decision, "queue");
    assert.equal(eventToolDecision("meetingJoin", {}).decision, "queue");
    assert.equal(
      eventToolDecision("chusky_pay_confirm_order", {}).decision,
      "queue"
    );
  });
});
