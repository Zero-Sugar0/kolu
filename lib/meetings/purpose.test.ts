import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calendarPurposeFromTitle,
  MEETING_PURPOSE_INSTRUCTIONS_MAX,
  MEETING_PURPOSE_MAX,
  normalizeMeetingPurpose,
  normalizeMeetingPurposeInstructions,
} from "./purpose";

describe("normalizeMeetingPurpose", () => {
  it("trims a topic and treats blanks as missing", () => {
    assert.equal(
      normalizeMeetingPurpose("  last quarter's losses  "),
      "last quarter's losses"
    );
    assert.equal(normalizeMeetingPurpose("   "), null);
    assert.equal(normalizeMeetingPurpose(undefined), null);
  });

  it("rejects a topic that is too long or not text", () => {
    assert.throws(
      () => normalizeMeetingPurpose("a".repeat(MEETING_PURPOSE_MAX + 1)),
      /120 characters/
    );
    assert.throws(() => normalizeMeetingPurpose(12), /must be text/);
  });
});

describe("normalizeMeetingPurposeInstructions", () => {
  it("trims private instructions and rejects overflow", () => {
    assert.equal(
      normalizeMeetingPurposeInstructions("  Handle the renewal.  "),
      "Handle the renewal."
    );
    assert.throws(
      () =>
        normalizeMeetingPurposeInstructions(
          "a".repeat(MEETING_PURPOSE_INSTRUCTIONS_MAX + 1)
        ),
      /2000 characters/
    );
  });
});

describe("calendarPurposeFromTitle", () => {
  it("uses a short public calendar title as the topic", () => {
    assert.equal(calendarPurposeFromTitle("Board sync"), "Board sync");
  });

  it("ignores generic, linked, and overly long titles", () => {
    assert.equal(calendarPurposeFromTitle("Calendar meeting"), null);
    assert.equal(
      calendarPurposeFromTitle("Join https://meet.google.com/abc-defg-hij"),
      null
    );
    assert.equal(calendarPurposeFromTitle("a".repeat(121)), null);
    assert.equal(calendarPurposeFromTitle("  "), null);
  });
});
