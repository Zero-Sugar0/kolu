import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { communicationStyleNote, TONE_OPTIONS } from "@/lib/onboarding/style";

describe("the communication style note", () => {
  it("is absent when the owner chose nothing", () => {
    assert.equal(communicationStyleNote({}), null);
    assert.equal(communicationStyleNote({ avoid: "  ", languages: "" }), null);
  });

  it("states the chosen tone", () => {
    const note = communicationStyleNote({ tone: "professional" });
    assert.ok(note);
    assert.match(note, /Tone: Formal and courteous/);
  });

  it("states the languages and what Yed must never say", () => {
    const note = communicationStyleNote({
      avoid: "a delivery date",
      languages: "English and Twi",
      tone: "direct",
    });
    assert.ok(note);
    assert.match(note, /Languages: English and Twi/);
    assert.match(note, /Never say or promise: a delivery date\./);
  });

  it("offers the three tones, each with a hint", () => {
    assert.deepEqual(
      TONE_OPTIONS.map((option) => option.value),
      ["friendly", "professional", "direct"]
    );
    for (const option of TONE_OPTIONS) {
      assert.ok(option.hint.length > 10);
    }
  });
});
