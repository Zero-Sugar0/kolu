import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseSkill } from "@/lib/skills/parse";

const good = `---
name: lead-finder
description: Finds leads. Use when the owner wants new prospects.
---

# Steps

1. Search.
`;

describe("parseSkill", () => {
  it("reads a valid skill and its body", () => {
    const result = parseSkill(good);
    assert.deepEqual(result.errors, []);
    assert.equal(result.skill?.name, "lead-finder");
    assert.equal(result.skill?.always, false);
    assert.match(result.skill?.body ?? "", /^# Steps/);
  });

  it("reads a YAML list of tools", () => {
    const result = parseSkill(`---
name: lead-finder
description: Finds leads.
tools:
  - listTasks
  - createTask
---

# Steps
`);
    assert.deepEqual(result.skill?.tools, ["listTasks", "createTask"]);
  });

  it("reads the always flag", () => {
    assert.equal(
      parseSkill(good.replace("description:", "always: true\ndescription:"))
        .skill?.always,
      true
    );
  });

  it("refuses a missing frontmatter, a bad name, a reserved word, a missing or long description, and a long body", () => {
    assert.match(
      parseSkill("# no frontmatter").errors[0],
      /Missing frontmatter/
    );
    assert.ok(
      parseSkill(
        good.replace("name: lead-finder", "name: Lead Finder")
      ).errors.some((e) => /name must be/.test(e))
    );
    assert.ok(
      parseSkill(
        good.replace("name: lead-finder", "name: claude-helper")
      ).errors.some((e) => /anthropic or claude/.test(e))
    );
    assert.ok(
      parseSkill(good.replace(/description: .*/, "description:")).errors.some(
        (e) => /required/.test(e)
      )
    );
    const longDesc = `---\nname: a-skill\ndescription: ${"x".repeat(1025)}\n---\nbody`;
    assert.ok(parseSkill(longDesc).errors.some((e) => /1024/.test(e)));
    const longBody = `---\nname: a-skill\ndescription: ok\n---\n${"line\n".repeat(600)}`;
    assert.ok(parseSkill(longBody).errors.some((e) => /500 lines/.test(e)));
  });
});
