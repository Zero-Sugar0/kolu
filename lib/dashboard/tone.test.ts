import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { TONE_CLASSES, toneClasses } from "@/lib/dashboard/tone";
import { DASHBOARD_TONES } from "@/lib/dashboard/types";

describe("dashboard tones", () => {
  it("has a colour set for every tone the schema allows", () => {
    assert.deepEqual(
      Object.keys(TONE_CLASSES).sort(),
      [...DASHBOARD_TONES].sort()
    );
  });

  it("gives every tone every class the card uses", () => {
    for (const tone of DASHBOARD_TONES) {
      for (const [key, value] of Object.entries(TONE_CLASSES[tone])) {
        assert.ok(value.length > 0, `${tone}.${key}`);
      }
    }
  });

  it("falls back to neutral for a missing or unknown tone, so the card never breaks", () => {
    assert.equal(toneClasses(undefined), TONE_CLASSES.neutral);
    assert.equal(toneClasses("purple-rain"), TONE_CLASSES.neutral);
    assert.equal(toneClasses("constructor"), TONE_CLASSES.neutral);
  });

  it("returns the matching colours for a known tone", () => {
    assert.equal(toneClasses("danger"), TONE_CLASSES.danger);
  });
});
