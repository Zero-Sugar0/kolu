import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { allSkills, findSkill, skillBody } from "@/lib/skills/catalog";
import { withSkillGate } from "@/lib/skills/gate";
import { loadSkillResource } from "@/lib/skills/load";
import { requireSkillBeforeAction } from "@/lib/skills/require";

describe("optional skills", () => {
  it("never blocks a tool because a skill is not loaded", () => {
    const gmail = requireSkillBeforeAction();
    const batch = requireSkillBeforeAction();
    assert.deepEqual(gmail, { ok: true, reason: "optional" });
    assert.deepEqual(batch, { ok: true, reason: "optional" });
  });

  it("lets a gated tool run without load_skill", async () => {
    const tools = withSkillGate(
      {
        GMAIL_SEND_EMAIL: {
          execute: async () => ({ sent: true }),
        },
      } as never,
      { scope: "chat-1", userId: "user-1" }
    );
    const execute = tools.GMAIL_SEND_EMAIL?.execute as
      | ((input: unknown, options: unknown) => Promise<unknown>)
      | undefined;
    assert.ok(execute);
    const result = await execute({}, {});
    assert.deepEqual(result, { sent: true });
    assert.equal(
      result &&
        typeof result === "object" &&
        "status" in result &&
        (result as { status?: unknown }).status === "skill_required",
      false
    );
  });

  it("imports the batch-2 skills and can read netsuite", () => {
    assert.ok(allSkills().length >= 405);
    const skill = findSkill("netsuite");
    assert.ok(skill);
    assert.match(skillBody("netsuite") ?? "", /Netsuite|NetSuite|netsuite/i);
    assert.ok(skill?.resources.includes("references/playbooks.md"));
    assert.ok(loadSkillResource("netsuite", "references/playbooks.md"));
    assert.ok(findSkill("1password"));
  });
});
