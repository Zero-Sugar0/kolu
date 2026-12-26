import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Composio } from "@composio/core";
import { VercelProvider } from "@composio/vercel";
import { MULTI_ACCOUNT_SESSION } from "@/lib/apps-accounts";

describe("Composio SDK", () => {
  it("constructs the core client and Vercel provider used by the app", () => {
    const composio = new Composio({
      apiKey: "test-key",
      provider: new VercelProvider(),
    });
    assert.equal(typeof composio.create, "function");
    assert.equal(typeof composio.connectedAccounts.list, "function");
    assert.equal(typeof composio.connectedAccounts.delete, "function");
    assert.equal(typeof composio.triggers.setWebhookSubscription, "function");
    assert.equal(typeof composio.webhooks.subscriptions.list, "function");
  });

  it("keeps the multi-account session options the SDK accepts", () => {
    assert.equal(MULTI_ACCOUNT_SESSION.enable, true);
    assert.equal(MULTI_ACCOUNT_SESSION.maxAccountsPerToolkit, 5);
    assert.equal(MULTI_ACCOUNT_SESSION.requireExplicitSelection, true);
  });
});
