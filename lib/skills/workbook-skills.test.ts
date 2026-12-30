import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { findSkillTool } from "@/lib/ai/tools/skills";
import { parseSkill } from "@/lib/skills/parse";

const SKILLS = [
  {
    name: "tasks-and-plans",
    tools: ["createTask", "listPlans", "getPlan"],
  },
  {
    name: "calendar-and-reminders",
    tools: ["calendarList", "calendarAdd", "calendarCancel"],
  },
  {
    name: "knowledge-base",
    tools: ["knowledgeSearch", "knowledgeProposeEntry"],
  },
  {
    name: "follow-ups",
    tools: ["followupList"],
  },
  {
    name: "memory",
    tools: ["saveMemory", "editMemoryFile", "knowledgeSearch"],
  },
] as const;

describe("workbook skills", () => {
  for (const skill of SKILLS) {
    it(`parses ${skill.name} with its tools`, () => {
      const source = readFileSync(
        join(process.cwd(), ".yed/skills", skill.name, "SKILL.md"),
        "utf8"
      );
      const parsed = parseSkill(source);
      assert.deepEqual(parsed.errors, []);
      assert.equal(parsed.skill?.name, skill.name);
      for (const tool of skill.tools) {
        assert.ok(parsed.skill?.tools.includes(tool), tool);
      }
    });
  }

  it("finds each new skill from its tools", async () => {
    const run = findSkillTool as unknown as {
      execute: (
        input: unknown
      ) =>
        | Promise<{ matches: { name: string }[] }>
        | { matches: { name: string }[] };
    };
    const found = await Promise.all(
      SKILLS.filter((item) => item.name !== "memory").map(async (skill) => ({
        matches: (await run.execute({ query: skill.tools[0] })).matches,
        name: skill.name,
      }))
    );
    for (const skill of found) {
      assert.ok(
        skill.matches.some((match) => match.name === skill.name),
        skill.name
      );
    }
  });
});
