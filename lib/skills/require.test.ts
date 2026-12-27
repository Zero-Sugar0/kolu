import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  mockDecisionFailure,
  resetDecisionTransport,
} from "@/lib/decisions/test-helpers";
import { allSkills, findSkill } from "@/lib/skills/catalog";
import {
  rememberSkillLocal,
  resetLoadedSkillsForTests,
} from "@/lib/skills/loaded-store";
import {
  requireSkillBeforeAction,
  SKILL_EXEMPT_TOOLS,
} from "@/lib/skills/require";

describe("mandatory skills", () => {
  beforeEach(() => {
    resetLoadedSkillsForTests();
    process.env.DECISIONS_ENABLED = "0";
  });

  afterEach(() => {
    resetDecisionTransport();
    resetLoadedSkillsForTests();
  });

  it("blocks a gmail action until the gmail skill is loaded", async () => {
    const blocked = await requireSkillBeforeAction({
      scope: "chat-1",
      toolName: "GMAIL_SEND_EMAIL",
      userId: "user-1",
    });
    assert.equal(blocked.ok, false);
    if (!blocked.ok) {
      assert.equal(blocked.load, "gmail");
    }

    rememberSkillLocal("user-1", "chat-1", "gmail");
    const allowed = await requireSkillBeforeAction({
      scope: "chat-1",
      toolName: "GMAIL_SEND_EMAIL",
      userId: "user-1",
    });
    assert.equal(allowed.ok, true);
  });

  it("lets mission control tools run without a skill", async () => {
    const toolNames = [
      "missionDone",
      "missionNote",
      "missionPlan",
      "missionWaitFor",
      "readMissionReference",
    ];
    const results = await Promise.all(
      toolNames.map((toolName) =>
        requireSkillBeforeAction({
          scope: "mission-1",
          toolName,
          userId: "user-1",
        })
      )
    );
    for (const [index, toolName] of toolNames.entries()) {
      assert.equal(SKILL_EXEMPT_TOOLS.has(toolName), true);
      assert.deepEqual(results[index], { ok: true, reason: "exempt" });
    }
  });

  it("allows professional judgment when no skill matches", async () => {
    const result = await requireSkillBeforeAction({
      scope: "chat-1",
      toolName: "totallyUnknownNativeTool",
      userId: "user-1",
    });
    assert.deepEqual(result, { ok: true, reason: "none" });
  });

  it("still requires a skill when decisions are off", async () => {
    process.env.DECISIONS_ENABLED = "0";
    const result = await requireSkillBeforeAction({
      scope: "chat-1",
      toolName: "GMAIL_SEND_EMAIL",
      userId: "user-1",
    });
    assert.equal(result.ok, false);
  });

  it("falls back to keyword search when Jev fails", async () => {
    process.env.DECISIONS_ENABLED = "1";
    process.env.AI_GATEWAY_API_KEY = "test-key";
    mockDecisionFailure(new Error("timeout"));
    const result = await requireSkillBeforeAction({
      scope: "chat-1",
      toolName: "GMAIL_SEND_EMAIL",
      userId: "user-1",
    });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.ok(result.matches.includes("gmail"));
    }
  });

  it("checks inner tools of a Composio multi-execute call", async () => {
    const result = await requireSkillBeforeAction({
      payload: { tools: [{ tool_slug: "GMAIL_SEND_EMAIL" }] },
      scope: "chat-1",
      toolName: "COMPOSIO_MULTI_EXECUTE_TOOL",
      userId: "user-1",
    });
    assert.equal(result.ok, false);
  });

  it("requires every skill in a multi-app Composio batch", async () => {
    rememberSkillLocal("user-1", "chat-1", "gmail");
    const result = await requireSkillBeforeAction({
      payload: {
        tools: [
          { tool_slug: "GMAIL_SEND_EMAIL" },
          { tool_slug: "SLACK_SEND_MESSAGE" },
        ],
      },
      scope: "chat-1",
      toolName: "COMPOSIO_MULTI_EXECUTE_TOOL",
      userId: "user-1",
    });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.load, "slack");
    }
  });

  it("requires the skill again after its content leaves the context", async () => {
    rememberSkillLocal("user-1", "chat-1", "gmail");
    const gone = await requireSkillBeforeAction({
      contextText: "Earlier conversation compacted. No skill body remains.",
      scope: "chat-1",
      toolName: "GMAIL_SEND_EMAIL",
      userId: "user-1",
    });
    assert.equal(gone.ok, false);

    const present = await requireSkillBeforeAction({
      contextText: '{"skill":"gmail","body":"Send mail carefully."}',
      scope: "chat-1",
      toolName: "GMAIL_SEND_EMAIL",
      userId: "user-1",
    });
    assert.equal(present.ok, true);
  });

  it("imports the batch-2 skills and can read netsuite", () => {
    assert.ok(allSkills().length >= 405);
    const skill = findSkill("netsuite");
    assert.ok(skill);
    assert.match(skill?.body ?? "", /Netsuite|NetSuite|netsuite/i);
    assert.ok(skill?.resources["references/playbooks.md"]);
    assert.ok(findSkill("1password"));
  });
});
