import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseComposioTriggerMessage } from "@/lib/agent-events/parse";

const userId = "11111111-1111-4111-8111-111111111111";

const message = {
  data: { from: "a@example.com", subject: "Invoice" },
  id: "msg_2f1c9e4a",
  metadata: {
    connected_account_id: "ca_1",
    log_id: "log_1",
    toolkit_slug: "gmail",
    trigger_id: "ti_1",
    trigger_slug: "GMAIL_NEW_GMAIL_MESSAGE",
    user_id: userId,
  },
  timestamp: "2026-01-15T10:30:00Z",
  type: "composio.trigger.message",
};

describe("parseComposioTriggerMessage", () => {
  it("returns the fields the agent needs", () => {
    const event = parseComposioTriggerMessage(message);
    assert.ok(event);
    assert.equal(event.id, "msg_2f1c9e4a");
    assert.equal(event.userId, userId);
    assert.equal(event.triggerSlug, "GMAIL_NEW_GMAIL_MESSAGE");
    assert.equal(event.toolkitSlug, "gmail");
    assert.deepEqual(event.data, message.data);
  });

  it("rejects a message with no user", () => {
    const body = {
      ...message,
      metadata: { ...message.metadata, user_id: null },
    };
    assert.equal(parseComposioTriggerMessage(body), null);
  });

  it("rejects a user id that is not a uuid", () => {
    const body = {
      ...message,
      metadata: { ...message.metadata, user_id: "user-123" },
    };
    assert.equal(parseComposioTriggerMessage(body), null);
  });

  it("rejects other event types", () => {
    assert.equal(
      parseComposioTriggerMessage({ ...message, type: "other" }),
      null
    );
    assert.equal(parseComposioTriggerMessage(null), null);
  });
});
