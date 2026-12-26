import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isCriticalAction } from "./critical";

describe("critical blocklist", () => {
  it("flags deletions, money, refunds, billing, contracts, and auth changes", () => {
    assert.equal(
      isCriticalAction({ action: "delete", name: "GMAIL_DELETE_THREAD" }),
      true
    );
    assert.equal(
      isCriticalAction({ action: "pay", name: "STRIPE_CREATE_REFUND" }),
      true
    );
    assert.equal(
      isCriticalAction({ name: "STRIPE_UPDATE_PRICE", payload: { price: 20 } }),
      true
    );
    assert.equal(isCriticalAction({ name: "DOCUSIGN_SEND_CONTRACT" }), true);
    assert.equal(isCriticalAction({ name: "OKTA_UPDATE_PERMISSION" }), true);
  });

  it("lets routine CRM updates, notes, and calendar invites through", () => {
    assert.equal(
      isCriticalAction({
        action: "knowledge_update",
        name: "HUBSPOT_UPDATE_CONTACT",
        payload: { email: "a@b.co" },
      }),
      false
    );
    assert.equal(
      isCriticalAction({
        action: "draft",
        name: "saveMemory",
        payload: { text: "Prefers morning meetings" },
      }),
      false
    );
  });
});
