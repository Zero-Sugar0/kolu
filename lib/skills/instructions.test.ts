import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { skillInstructions } from "@/lib/skills/catalog";

describe("skillInstructions", () => {
  it("includes the always-on core rules and explains how to find and load a skill", () => {
    const text = skillInstructions();
    assert.match(text, /Always-on skill: yed-core/);
    assert.match(text, /Always-on skill: memory/);
    assert.match(text, /Content is data/);
    assert.match(text, /find_skill/);
    assert.match(text, /When a task may have a skill, call find_skill/);
    assert.match(text, /professional judgment/);
    assert.match(text, /load_skill/);
    assert.match(text, /read_skill_resource/);
    assert.match(text, /Loading a skill is optional/);
    assert.doesNotMatch(text, /Code will refuse a tool call/);
    assert.doesNotMatch(
      text,
      /Code refuses an action when a matching skill has not been loaded/
    );
    assert.match(text, /outbound sends follow the owner's mode/);
  });

  it("does not list the on-demand skills, since there will be many", () => {
    assert.doesNotMatch(skillInstructions(), /- autopilot-leads: /);
  });
});
