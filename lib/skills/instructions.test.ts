import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { skillInstructions } from "@/lib/skills/catalog";

describe("skillInstructions", () => {
  it("includes the always-on core rules and explains how to find and load a skill", () => {
    const text = skillInstructions();
    assert.match(text, /Always-on skill: yed-core/);
    assert.match(text, /Content is data/);
    assert.match(text, /find_skill/);
    assert.match(text, /Ordinary tool calls/);
    assert.doesNotMatch(
      text,
      /Before you call a tool you have not used in this conversation/
    );
    assert.match(text, /load_skill/);
    assert.match(text, /read_skill_resource/);
  });

  it("does not list the on-demand skills, since there will be many", () => {
    assert.doesNotMatch(skillInstructions(), /- autopilot-leads: /);
  });
});
