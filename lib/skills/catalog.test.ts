import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readSkillResource } from "@/lib/skills/catalog";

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

describe("find_skill", () => {
  it("finds the autopilot skill for one of its tools, and nothing for an unrelated task", async () => {
    const { findSkillTool } = await import("@/lib/ai/tools/skills");
    const run = findSkillTool as unknown as {
      execute: (
        input: unknown
      ) =>
        | Promise<{ matches: { name: string }[] }>
        | { matches: { name: string }[] };
    };
    const found = await run.execute({ query: "autopilotRecordSend" });
    assert.equal(found.matches[0]?.name, "autopilot-leads");
    const none = await run.execute({ query: "bake a sourdough loaf" });
    assert.deepEqual(none.matches, []);
  });
});
