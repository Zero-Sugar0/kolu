import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { THINK_OPTIONS } from "@/lib/voice/options";

// Deepgram's managed call models, as listed by GET /v1/agent/settings/think/models.
// Deepgram refuses a call whose model or provider type is not on this list. Update it
// when Deepgram's list changes. Deepgram's own Early Access models are left out of
// production on purpose.
const DEEPGRAM_MANAGED_MODELS: readonly { model: string; provider: string }[] =
  [
    { model: "gpt-5.2", provider: "open_ai" },
    { model: "gpt-5.4", provider: "open_ai" },
    { model: "gpt-4.1", provider: "open_ai" },
    { model: "gpt-4.1-mini", provider: "open_ai" },
    { model: "gpt-4o", provider: "open_ai" },
    { model: "gpt-4o-mini", provider: "open_ai" },
    { model: "gpt-5.1", provider: "open_ai" },
    { model: "gpt-5.4-mini", provider: "open_ai" },
    { model: "gpt-5.4-nano", provider: "open_ai" },
    { model: "gpt-5.5", provider: "open_ai" },
    { model: "gpt-5.6-luna", provider: "open_ai" },
    { model: "gpt-5.6-terra", provider: "open_ai" },
    { model: "gpt-6-luna", provider: "open_ai" },
    { model: "gpt-6.1-terra", provider: "open_ai" },
    { model: "claude-haiku-4-5", provider: "anthropic" },
    { model: "claude-haiku-5-5", provider: "anthropic" },
    { model: "claude-sonnet-4-6", provider: "anthropic" },
    { model: "claude-sonnet-5", provider: "anthropic" },
    { model: "claude-sonnet-5-5", provider: "anthropic" },
    { model: "gemini-2.5-flash-lite", provider: "google" },
    { model: "gemini-3-flash-preview", provider: "google" },
    { model: "gemini-3.1-flash-lite", provider: "google" },
    { model: "gemini-3.1-pro-preview", provider: "google" },
    { model: "gemini-3.5-flash", provider: "google" },
    { model: "gemini-3.5-flash-lite", provider: "google" },
    { model: "gemini-3.6-flash", provider: "google" },
    { model: "gemini-3.8-flash", provider: "google" },
    { model: "openai/gpt-oss-20b", provider: "groq" },
    { model: "nvidia/nemotron-3.5-lightning-30b-a3b", provider: "nvidia" },
  ];

describe("call model options", () => {
  for (const option of THINK_OPTIONS) {
    it(`${option.label} is a Deepgram managed model under its provider type`, () => {
      const match = DEEPGRAM_MANAGED_MODELS.find(
        (managed) => managed.model === option.model
      );
      assert.ok(match, `${option.model} is not on Deepgram's managed list`);
      assert.equal(
        match.provider,
        option.provider,
        `${option.model} has the wrong provider type`
      );
    });
  }

  it("keeps the recommended default first", () => {
    assert.equal(THINK_OPTIONS[0]?.model, "claude-haiku-5-5");
  });

  it("offers every production managed model from Deepgram's list", () => {
    assert.equal(THINK_OPTIONS.length, DEEPGRAM_MANAGED_MODELS.length);
  });
});
