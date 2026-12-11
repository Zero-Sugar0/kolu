import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  accountDisplayName,
  cleanAccountLabel,
  isLabelTaken,
  MAX_ACCOUNT_LABEL_LENGTH,
  MAX_ACCOUNTS_PER_APP,
  MULTI_ACCOUNT_SESSION,
} from "@/lib/apps-accounts";

describe("cleanAccountLabel", () => {
  it("treats a blank or missing name as no name", () => {
    assert.equal(cleanAccountLabel(undefined), undefined);
    assert.equal(cleanAccountLabel(null), undefined);
    assert.equal(cleanAccountLabel("   "), undefined);
  });

  it("trims and collapses spaces", () => {
    assert.equal(cleanAccountLabel("  Work   email "), "Work email");
  });

  it("rejects a name that is too long", () => {
    assert.throws(
      () => cleanAccountLabel("x".repeat(MAX_ACCOUNT_LABEL_LENGTH + 1)),
      /up to 40 characters/
    );
    assert.equal(
      cleanAccountLabel("x".repeat(MAX_ACCOUNT_LABEL_LENGTH)),
      "x".repeat(MAX_ACCOUNT_LABEL_LENGTH)
    );
  });

  it("rejects control characters and non-text", () => {
    assert.throws(
      () => cleanAccountLabel("bad\u0007name"),
      /control characters/
    );
    assert.throws(() => cleanAccountLabel(42), /must be text/);
  });
});

describe("isLabelTaken", () => {
  it("matches names ignoring case and spacing around them", () => {
    assert.equal(isLabelTaken(["Work", "Personal"], "work"), true);
    assert.equal(isLabelTaken(["Work"], "Personal"), false);
  });
});

describe("accountDisplayName", () => {
  it("prefers the owner's name", () => {
    assert.deepEqual(
      accountDisplayName({ alias: "Work", id: "ca_1", wordId: "silver-fox" }),
      { label: "Work", named: true }
    );
  });

  it("falls back to Composio's generated name", () => {
    assert.deepEqual(
      accountDisplayName({ alias: null, id: "ca_1", wordId: "silver-fox" }),
      { label: "silver-fox", named: false }
    );
  });

  it("uses the end of the id as a last resort", () => {
    assert.deepEqual(accountDisplayName({ id: "ca_abcd1234" }), {
      label: "Account 1234",
      named: false,
    });
  });
});

describe("multi-account session settings", () => {
  it("turns on multi-account mode and requires the agent to name the account", () => {
    assert.equal(MULTI_ACCOUNT_SESSION.enable, true);
    assert.equal(MULTI_ACCOUNT_SESSION.requireExplicitSelection, true);
    assert.equal(
      MULTI_ACCOUNT_SESSION.maxAccountsPerToolkit,
      MAX_ACCOUNTS_PER_APP
    );
  });

  it("stays inside Composio's allowed range of 2 to 10 accounts", () => {
    assert.ok(MAX_ACCOUNTS_PER_APP >= 2 && MAX_ACCOUNTS_PER_APP <= 10);
  });
});
