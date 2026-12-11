import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { singleAsteriskEmphasis } from "@/lib/channels/text-emphasis";

describe("singleAsteriskEmphasis", () => {
  it("turns double-asterisk bold into single-asterisk emphasis", () => {
    assert.equal(
      singleAsteriskEmphasis("**GMAIL_NEW_GMAIL_MESSAGE**\n\nA note."),
      "*GMAIL_NEW_GMAIL_MESSAGE*\n\nA note."
    );
  });

  it("leaves single-asterisk italic and plain text alone", () => {
    assert.equal(
      singleAsteriskEmphasis("*Hello* and plain"),
      "*Hello* and plain"
    );
  });

  it("handles several spans on one line", () => {
    assert.equal(
      singleAsteriskEmphasis("**Total** due **Friday**"),
      "*Total* due *Friday*"
    );
  });
});
