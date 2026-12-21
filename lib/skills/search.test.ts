import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type SearchableSkill, searchSkills } from "@/lib/skills/search";

const skills: SearchableSkill[] = [
  { always: true, description: "The core rules.", name: "yed-core", tools: [] },
  {
    always: false,
    description: "Send and read email.",
    name: "gmail-basics",
    tools: ["gmail"],
  },
  {
    always: false,
    description: "Run commands in a sandbox.",
    name: "sandbox-runner",
    tools: ["sandbox"],
  },
  {
    always: false,
    description: "Make PDF reports and invoices.",
    name: "pdf-documents",
    tools: ["createPdfDocument"],
  },
  {
    always: false,
    description: "Find leads and send email outreach.",
    name: "autopilot-leads",
    tools: [],
  },
];

describe("searchSkills", () => {
  it("ranks a matching tool name first", () => {
    assert.equal(searchSkills(skills, "gmail")[0].name, "gmail-basics");
    assert.equal(
      searchSkills(skills, "use the sandbox")[0].name,
      "sandbox-runner"
    );
  });

  it("matches a task by its words in the name or the description", () => {
    assert.equal(
      searchSkills(skills, "make an invoice")[0].name,
      "pdf-documents"
    );
    assert.equal(
      searchSkills(skills, "send email outreach")[0].name,
      "autopilot-leads"
    );
  });

  it("never returns the always-on skill, and returns nothing for an unrelated query", () => {
    assert.ok(
      !searchSkills(skills, "core rules").some(
        (skill) => skill.name === "yed-core"
      )
    );
    assert.deepEqual(searchSkills(skills, "weather in Accra"), []);
  });

  it("returns no more than the limit", () => {
    assert.ok(searchSkills(skills, "email sandbox pdf leads", 2).length <= 2);
  });
});
