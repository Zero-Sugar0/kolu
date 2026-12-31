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
    assert.equal(
      isCriticalAction({
        name: "OKTA_UPDATE_USER",
        payload: { note: "disable 2FA" },
      }),
      true
    );
    assert.equal(
      isCriticalAction({
        name: "OKTA_UPDATE_USER",
        payload: { note: "reset MFA" },
      }),
      true
    );
  });

  it("does not treat 2fa inside a UUID or other identifier as an auth change", () => {
    assert.equal(
      isCriticalAction({
        action: "send_followup",
        name: "GMAIL_SEND_EMAIL",
        payload: {
          body: "Thanks for the meeting.",
          sourceKey: "meeting:a2fa1234-5678-4abc-8def-0123456789ab",
        },
      }),
      false
    );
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
