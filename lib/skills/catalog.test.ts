import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  alwaysOnSkillText,
  readSkillResource,
  skillCatalogLines,
} from "@/lib/skills/catalog";

describe("skill catalog", () => {
  it("lists the on-demand skills by name and description, and keeps the always-on rules in the prompt text", () => {
    const lines = skillCatalogLines();
    assert.ok(lines.some((line) => line.startsWith("- autopilot-leads: ")));
    assert.ok(!lines.some((line) => line.includes("yed-core")));
    assert.match(alwaysOnSkillText(), /Ask before any action/);
  });
});

describe("reading a skill resource", () => {
  it("reads a reference file that a skill ships", () => {
    const result = readSkillResource(
      "autopilot-leads",
      "references/contact-rules.md"
    );
    assert.ok("content" in result);
  });

  it("refuses a path outside the skill's folders, and a missing skill or file", () => {
    assert.ok(
      "error" in readSkillResource("autopilot-leads", "../../package.json")
    );
    assert.ok("error" in readSkillResource("autopilot-leads", "SKILL.md"));
    assert.ok("error" in readSkillResource("nope", "references/x.md"));
    assert.ok(
      "error" in readSkillResource("autopilot-leads", "references/missing.md")
    );
  });
});
