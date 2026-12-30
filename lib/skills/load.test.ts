import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { skillBody, skillInstructions } from "@/lib/skills/catalog";
import {
  loadSkillBody,
  loadSkillResource,
  resetSkillLoadCacheForTests,
} from "@/lib/skills/load";

describe("skill body loading", () => {
  it("loads a skill body from disk and caches it", () => {
    resetSkillLoadCacheForTests();
    const first = loadSkillBody("yed-core");
    const second = loadSkillBody("yed-core");
    assert.ok(first);
    assert.equal(first, second);
    assert.match(first ?? "", /Follow the three autonomy tiers/);
  });

  it("returns null for a missing skill instead of throwing", () => {
    assert.equal(loadSkillBody("no-such-skill"), null);
    assert.equal(skillBody("no-such-skill"), null);
    assert.equal(loadSkillResource("yed-core", "references/missing.md"), null);
  });

  it("still builds always-on instructions from the on-disk core skill", () => {
    assert.match(skillInstructions(), /Always-on skill: yed-core/);
  });
});

describe("generated skill index", () => {
  it("does not embed skill bodies or resource text", () => {
    const source = readFileSync(
      join(process.cwd(), "lib", "skills", "generated.ts"),
      "utf8"
    );
    assert.equal(source.includes('"body":'), false);
    assert.equal(source.includes("YED Operator Skill"), false);
    assert.equal(source.includes('references/playbooks.md":'), false);
    assert.ok(source.includes('"name": "yed-core"'));
  });
});
