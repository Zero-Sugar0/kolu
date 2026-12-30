import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { ROUTED } from "@/lib/ai/tools/forge-routed";

// The Forge skill must name every typed search tool. If a tool is added to the code and not to
// the skill, the agent cannot know it exists, so this test fails until the skill is updated.
describe("Forge skill names every typed search tool", () => {
  const skill = readFileSync(".yed/skills/forge/SKILL.md", "utf8");
  for (const spec of ROUTED.filter((item) => item.name.startsWith("search"))) {
    it(`names ${spec.name}`, () => {
      assert.ok(
        skill.includes(`\`${spec.name}\``),
        `${spec.name} is missing from the Forge skill`
      );
    });
  }
});

// The agent reads the compiled catalog, not the folder. This checks the text the agent gets.
describe("the agent's catalog has the Forge typed-tool section", () => {
  it("serves the Forge skill with the typed search tools in its body", async () => {
    const { allSkills, skillBody } = await import("@/lib/skills/catalog");
    const forge = allSkills().find((skill) => skill.name === "forge");
    assert.ok(forge, "the forge skill is in the catalog");
    const body = skillBody("forge") ?? "";
    assert.ok(
      body.includes("Typed Search Tools (Use These First)"),
      "section missing from the catalog"
    );
    assert.ok(
      body.includes("`searchRedditPosts`"),
      "newest tool missing from the catalog"
    );
    assert.equal(body.includes("0% markup"), false);
    assert.ok(body.includes("owner's price"));
  });
});
