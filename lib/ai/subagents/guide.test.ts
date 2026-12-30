import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { systemPrompt } from "@/lib/ai/prompts";
import { AGENTS, DEPARTMENT_IDS } from "@/lib/ai/subagents/departments";
import { DEPARTMENT_PURPOSE, subagentGuide } from "@/lib/ai/subagents/guide";

describe("specialist guide", () => {
  it("names every department with its purpose", () => {
    const guide = subagentGuide();
    for (const department of DEPARTMENT_IDS) {
      assert.ok(
        guide.includes(`- ${department}: ${DEPARTMENT_PURPOSE[department]}`),
        department
      );
    }
  });

  it("names every specialist the delegate tool can run, so the guide cannot drift", () => {
    const guide = subagentGuide();
    for (const agent of AGENTS) {
      assert.ok(guide.includes(agent.name), `missing ${agent.name}`);
    }
  });

  it("tells the agent when to delegate, how to brief, and how to use the reply", () => {
    const guide = subagentGuide();
    assert.match(guide, /delegate tool/);
    assert.match(guide, /When to delegate/);
    assert.match(guide, /How to brief/);
    assert.match(
      guide,
      /already has the business facts, memory policy, and knowledge rules/
    );
    assert.match(guide, /Do not paste the specialist's raw output/);
  });

  it("is in the chat prompt when tools are on, and absent when they are off", () => {
    const hints = {
      city: undefined,
      country: undefined,
      latitude: undefined,
      longitude: undefined,
    } as never;
    const withTools = systemPrompt({
      hasAppsTools: false,
      requestHints: hints,
      supportsTools: true,
    });
    const without = systemPrompt({
      hasAppsTools: false,
      requestHints: hints,
      supportsTools: false,
    });
    assert.ok(withTools.includes("Specialists you can hand work to"));
    assert.equal(without.includes("Specialists you can hand work to"), false);
  });
});
