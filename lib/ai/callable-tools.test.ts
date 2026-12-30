import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AGENT_CORE_RULES } from "@/lib/ai/agent-context";
import { businessPrompt, regularPrompt } from "@/lib/ai/prompts";
import { ALWAYS_ON_TOOLS, isAlwaysOn } from "@/lib/ai/tool-pool";

const PROMPT_TOOLS = [
  "listMemory",
  "saveMemory",
  "knowledgeSearch",
  "webSearch",
  "webFetch",
  "calendarList",
  "createPlan",
  "timerSet",
] as const;

describe("prompt-named tools are callable", () => {
  it("keeps every tool the chat prompt orders on the always-on list", () => {
    const prompt = `${regularPrompt}\n${businessPrompt}\n${AGENT_CORE_RULES}`;
    for (const name of PROMPT_TOOLS) {
      assert.match(prompt, new RegExp(name));
      assert.equal(isAlwaysOn(name), true, name);
      assert.equal(
        (ALWAYS_ON_TOOLS as readonly string[]).includes(name),
        true,
        name
      );
    }
  });
});
