import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { actionKind } from "@/lib/composio/action-kind";

describe("the kind of an action", () => {
  it("reads the verb in a Composio action name", () => {
    assert.equal(actionKind("GMAIL_SEND_EMAIL"), "send");
    assert.equal(actionKind("GMAIL_BATCH_MODIFY_MESSAGES"), "update");
    assert.equal(actionKind("GOOGLESHEETS_ADD_ROW"), "create");
    assert.equal(actionKind("HUBSPOT_DELETE_CONTACT"), "delete");
    assert.equal(actionKind("GOOGLECALENDAR_LIST_EVENTS"), "list");
    assert.equal(actionKind("GMAIL_FETCH_EMAILS"), "read");
  });

  it("reads camelCase names too", () => {
    assert.equal(actionKind("sendEmailReply"), "send");
    assert.equal(actionKind("searchContacts"), "search");
  });

  it("returns nothing when no verb is recognised", () => {
    assert.equal(actionKind("ZZZ_THING"), null);
    assert.equal(actionKind("sandboxRun"), null);
  });
});
