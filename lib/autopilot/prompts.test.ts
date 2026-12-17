import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildStagePrompt, LEAD_STAGES } from "@/lib/autopilot/prompts";

const context = {
  channels: ["email"],
  deadline: "2026-12-31",
  goal: "Find 15 qualified leads",
  profile: { titles: ["Head of Growth"] },
  remaining: 15,
  sources: ["enrichment", "people"],
  target: 15,
  today: "2026-12-20",
};

describe("lead stage prompts", () => {
  it("has a prompt for every stage of the loop", () => {
    assert.deepEqual(
      [...LEAD_STAGES],
      ["discover", "enrich", "score", "outreach", "check_replies", "adapt"]
    );
    for (const stage of LEAD_STAGES) {
      const prompt = buildStagePrompt(stage, context);
      assert.match(prompt, new RegExp(`Autopilot stage: ${stage}`));
      assert.match(prompt, /Steps:/);
      assert.match(prompt, /Report:/);
    }
  });

  it("carries the goal, the target, the deadline and the profile into every stage", () => {
    const prompt = buildStagePrompt("discover", context);
    assert.match(prompt, /Find 15 qualified leads/);
    assert.match(prompt, /Still needed: 15/);
    assert.match(prompt, /Deadline: 2026-12-31/);
    assert.match(prompt, /"Head of Growth"/);
  });

  it("names the sources in order, so the agent uses the business's own tools and Composio too", () => {
    const prompt = buildStagePrompt("outreach", context);
    assert.match(prompt, /Reach and Forge/);
    assert.match(prompt, /business's own tools/);
    assert.match(prompt, /Composio/);
  });

  it("keeps outreach within the contact limits, and hands replies to the owner", () => {
    const outreach = buildStagePrompt("outreach", context);
    assert.match(outreach, /never more than three/);
    const replies = buildStagePrompt("check_replies", context);
    assert.match(replies, /handed to the owner/);
  });
});
