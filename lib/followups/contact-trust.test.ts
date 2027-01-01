import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isTrustedContactSource } from "./contact-trust";
import { statedEmailsFromLines } from "./stated-email";

describe("trusted contact sources", () => {
  it("trusts calendar, Recall, lead, call, owner, and stated addresses", () => {
    for (const source of [
      "call_number",
      "calendar_attendee",
      "existing_lead",
      "owner_confirmed",
      "recall_participant",
      "participant_stated",
    ]) {
      assert.equal(isTrustedContactSource(source), true, source);
    }
  });

  it("does not trust an unknown source", () => {
    assert.equal(isTrustedContactSource("guessed_from_name"), false);
  });
});

describe("stated emails", () => {
  it("reads an email the participant said", () => {
    const stated = statedEmailsFromLines([
      { speaker: "Ada", text: "You can reach me at ada@example.com" },
    ]);
    assert.deepEqual(stated, [{ email: "ada@example.com", speaker: "Ada" }]);
  });

  it("does not invent an email from a name", () => {
    assert.deepEqual(
      statedEmailsFromLines([{ speaker: "Ada", text: "This is Ada." }]),
      []
    );
  });
});
