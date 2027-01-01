import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isTrustedContactSource,
  UNTRUSTED_CONTACT_SOURCES,
} from "./contact-trust";

describe("trusted contact sources", () => {
  it("trusts the call number, calendar, lead, stated, and owner-confirmed addresses", () => {
    for (const source of [
      "call_number",
      "calendar_attendee",
      "existing_lead",
      "owner_confirmed",
      "participant_stated",
      "name_mapping",
    ]) {
      assert.equal(isTrustedContactSource(source), true, source);
    }
  });

  it("does not trust a Recall email or a fuzzy match", () => {
    for (const source of UNTRUSTED_CONTACT_SOURCES) {
      assert.equal(isTrustedContactSource(source), false, source);
    }
    assert.equal(isTrustedContactSource("guessed_from_name"), false);
    assert.equal(isTrustedContactSource("recall_participant"), false);
  });
});
