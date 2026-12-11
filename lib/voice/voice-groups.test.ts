import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { VOICE_OPTIONS } from "@/lib/voice/options";
import { groupVoices } from "@/lib/voice/voice-groups";

describe("voice catalog", () => {
  it("has no duplicate ids", () => {
    const ids = VOICE_OPTIONS.map((voice) => voice.id);
    assert.equal(new Set(ids).size, ids.length);
  });

  it("uses Flux model names for English, the only language the agent speaks", () => {
    for (const voice of VOICE_OPTIONS) {
      assert.match(voice.id, /^flux-[a-z]+-en$/, voice.id);
    }
  });

  it("lists more than the original eight voices", () => {
    assert.ok(
      VOICE_OPTIONS.length >= 50,
      `only ${VOICE_OPTIONS.length} voices`
    );
  });

  it("has a featured set the picker can lead with", () => {
    const featured = VOICE_OPTIONS.filter((voice) => voice.featured);
    assert.ok(featured.length >= 12);
  });
});

describe("groupVoices", () => {
  it("puts the featured voices first, under their own heading", () => {
    const groups = groupVoices(VOICE_OPTIONS);
    assert.equal(groups[0].heading, "Featured");
    assert.ok(groups[0].voices.every((voice) => voice.featured));
  });

  it("then groups by accent, in a fixed order", () => {
    const headings = groupVoices(VOICE_OPTIONS).map((group) => group.heading);
    assert.deepEqual(
      headings.slice(1),
      [
        "American",
        "British",
        "Australian",
        "Canadian",
        "Irish",
        "Indian",
      ].filter((h) => headings.includes(h))
    );
  });

  it("keeps every voice inside its accent group", () => {
    for (const group of groupVoices(VOICE_OPTIONS).slice(1)) {
      const { accent } = group.voices[0];
      assert.ok(
        group.voices.every((voice) => voice.accent === accent),
        group.heading
      );
    }
  });

  it("omits a group when no voice has that accent", () => {
    const onlyAmerican = VOICE_OPTIONS.filter(
      (voice) => voice.accent === "american"
    );
    const headings = groupVoices(onlyAmerican).map((group) => group.heading);
    assert.ok(!headings.includes("Irish"));
  });
});
