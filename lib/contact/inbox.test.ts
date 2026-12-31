import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { contactInboxEmail } from "./inbox";

const ORIGINAL_LEGAL = process.env.LEGAL_CONTACT_EMAIL;
const ORIGINAL_OWNER = process.env.PLATFORM_OWNER_EMAIL;

afterEach(() => {
  process.env.LEGAL_CONTACT_EMAIL = ORIGINAL_LEGAL ?? "";
  process.env.PLATFORM_OWNER_EMAIL = ORIGINAL_OWNER ?? "";
});

describe("contactInboxEmail", () => {
  it("prefers LEGAL_CONTACT_EMAIL over PLATFORM_OWNER_EMAIL", () => {
    process.env.LEGAL_CONTACT_EMAIL = "legal@example.com";
    process.env.PLATFORM_OWNER_EMAIL = "owner@example.com";
    assert.equal(contactInboxEmail(), "legal@example.com");
  });

  it("falls back to PLATFORM_OWNER_EMAIL", () => {
    process.env.LEGAL_CONTACT_EMAIL = "";
    process.env.PLATFORM_OWNER_EMAIL = "owner@example.com";
    assert.equal(contactInboxEmail(), "owner@example.com");
  });

  it("returns undefined when neither address is set", () => {
    process.env.LEGAL_CONTACT_EMAIL = "";
    process.env.PLATFORM_OWNER_EMAIL = "";
    assert.equal(contactInboxEmail(), undefined);
  });
});
