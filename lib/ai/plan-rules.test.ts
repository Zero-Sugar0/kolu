import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { businessPrompt } from "@/lib/ai/prompts";

describe("plan progress rules", () => {
  it("tells the agent to keep a plan current as it works, in the same turn", () => {
    assert.match(businessPrompt, /keep it current as you work/);
    assert.match(businessPrompt, /mark it in_progress with updatePlanStep/);
    assert.match(
      businessPrompt,
      /mark it done with updatePlanStep in that same turn/
    );
    assert.match(
      businessPrompt,
      /Never leave a step that no longer applies pending/
    );
  });
});
