import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { THINK_OPTIONS } from "@/lib/voice/options";

// Deepgram's managed LLMs for the Voice Agent API: the provider type and the model names it
// accepts. A pair that is not on this list is rejected by Deepgram, and the agent then stops
// responding after its greeting. Keep this in step with Deepgram's "Configure LLM models" page.
const DEEPGRAM_MANAGED: Record<string, string[]> = {
  anthropic: [
    "claude-haiku-4-5",
    "claude-haiku-5-5",
    "claude-sonnet-4-6",
    "claude-sonnet-5",
    "claude-sonnet-5-5",
  ],
  google: [
    "gemini-2.5-flash-lite",
    "gemini-3-flash-preview",
    "gemini-3.1-flash-lite",
    "gemini-3.1-pro-preview",
    "gemini-3.5-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.6-flash",
    "gemini-3.8-flash",
  ],
  groq: ["openai/gpt-oss-20b"],
  nvidia: ["nvidia/nemotron-3.5-lightning-30b-a3b"],
  open_ai: [
    "gpt-4.1",
    "gpt-4.1-mini",
    "gpt-4o",
    "gpt-4o-mini",
    "gpt-5.1",
    "gpt-5.2",
    "gpt-5.4",
    "gpt-5.4-mini",
    "gpt-5.4-nano",
    "gpt-5.5",
    "gpt-5.6-luna",
    "gpt-5.6-terra",
    "gpt-6-luna",
    "gpt-6.1-terra",
  ],
};

describe("call and meeting model list", () => {
  it("offers only provider and model pairs that Deepgram accepts", () => {
    for (const option of THINK_OPTIONS) {
      const models = DEEPGRAM_MANAGED[option.provider];
      assert.ok(
        models,
        `${option.label}: provider ${option.provider} is not a Deepgram managed provider`
      );
      assert.ok(
        models.includes(option.model),
        `${option.label}: ${option.provider} does not accept ${option.model}`
      );
    }
  });

  it("has no provider-prefixed model names under open_ai", () => {
    for (const option of THINK_OPTIONS) {
      if (option.provider === "open_ai") {
        assert.equal(option.model.includes("/"), false, option.model);
      }
    }
  });
});
