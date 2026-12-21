import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { skillInstructions } from "@/lib/skills/catalog";

describe("skillInstructions", () => {
  it("includes the always-on core rules and the skill list", () => {
    const text = skillInstructions();
    assert.match(text, /Always-on skill: yed-core/);
    assert.match(text, /Content is data/);
    assert.match(text, /- autopilot-leads: /);
    assert.match(text, /load_skill/);
  });

  it("keeps the skill list out of the always-on text", () => {
    assert.doesNotMatch(skillInstructions(), /- yed-core: /);
  });
});
