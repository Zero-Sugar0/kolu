import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { VOICE_OPTIONS, type VoiceAccent } from "@/lib/voice/options";
import { groupVoices } from "@/lib/voice/voice-groups";

const ACCENTS_BY_HEADING: Record<string, VoiceAccent[]> = {
  "Accented English": ["accented"],
  American: ["american"],
  Australian: ["australian"],
  British: ["british"],
  Canadian: ["canadian"],
  Indian: ["indian"],
  Irish: ["irish"],
  "Other English": ["south-african", "singaporean", "filipino", "sri-lankan"],
};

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

  it("lists every English voice in the catalog", () => {
    assert.equal(VOICE_OPTIONS.length, 126);
  });

  it("has a featured set the picker can lead with", () => {
    assert.ok(VOICE_OPTIONS.filter((voice) => voice.featured).length >= 12);
  });

  it("gives every accent other than the six flagged ones a label", () => {
    for (const voice of VOICE_OPTIONS) {
      if (
        ![
          "american",
          "british",
          "australian",
          "canadian",
          "irish",
          "indian",
        ].includes(voice.accent)
      ) {
        assert.ok(voice.accentLabel, `${voice.id} has no accent label`);
      }
    }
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
    assert.deepEqual(headings, [
      "Featured",
      "American",
      "British",
      "Australian",
      "Canadian",
      "Irish",
      "Indian",
      "Other English",
      "Accented English",
    ]);
  });

  it("puts each voice in the group for its accent", () => {
    for (const group of groupVoices(VOICE_OPTIONS).slice(1)) {
      const allowed = ACCENTS_BY_HEADING[group.heading];
      assert.ok(
        group.voices.every((voice) => allowed.includes(voice.accent)),
        group.heading
      );
    }
  });

  it("shows every English voice once in the accent groups", () => {
    const total = groupVoices(VOICE_OPTIONS)
      .slice(1)
      .reduce((sum, group) => sum + group.voices.length, 0);
    assert.equal(total, VOICE_OPTIONS.length);
  });

  it("omits a group when no voice has that accent", () => {
    const onlyAmerican = VOICE_OPTIONS.filter(
      (voice) => voice.accent === "american"
    );
    const headings = groupVoices(onlyAmerican).map((group) => group.heading);
    assert.ok(!headings.includes("Irish"));
  });
});
