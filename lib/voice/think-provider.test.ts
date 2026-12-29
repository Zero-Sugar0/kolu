import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { thinkProviderConfig } from "@/lib/voice/think-provider";

describe("thinkProviderConfig", () => {
  it("sets Google AI Studio version for managed Gemini models", () => {
    assert.deepEqual(
      thinkProviderConfig({
        model: "gemini-3.5-flash",
        provider: "google",
      }),
      {
        model: "gemini-3.5-flash",
        temperature: 0.5,
        type: "google",
        version: "ai-studio-v1beta",
      }
    );
  });

  it("omits temperature for the verified Anthropic and OpenAI models", () => {
    for (const choice of [
      { model: "claude-haiku-5-5", provider: "anthropic" },
      { model: "claude-sonnet-5", provider: "anthropic" },
      { model: "claude-sonnet-5-5", provider: "anthropic" },
      { model: "gpt-5.5", provider: "open_ai" },
    ]) {
      assert.equal("temperature" in thinkProviderConfig(choice), false);
    }
    assert.deepEqual(
      thinkProviderConfig({
        model: "claude-haiku-5-5",
        provider: "anthropic",
      }),
      {
        model: "claude-haiku-5-5",
        type: "anthropic",
      }
    );
    assert.deepEqual(
      thinkProviderConfig({ model: "gpt-5.5", provider: "open_ai" }),
      {
        model: "gpt-5.5",
        type: "open_ai",
      }
    );
  });

  it("sets reasoning_mode none for OpenAI models whose tools conflict with reasoning", () => {
    for (const model of [
      "gpt-6-luna",
      "gpt-6.1-terra",
      "gpt-5.6-luna",
      "gpt-5.6-terra",
    ]) {
      assert.deepEqual(thinkProviderConfig({ model, provider: "open_ai" }), {
        model,
        reasoning_mode: "none",
        temperature: 0.5,
        type: "open_ai",
      });
    }
  });

  it("keeps temperature and omits reasoning_mode for other managed models", () => {
    assert.deepEqual(
      thinkProviderConfig({
        model: "claude-haiku-4-5",
        provider: "anthropic",
      }),
      {
        model: "claude-haiku-4-5",
        temperature: 0.5,
        type: "anthropic",
      }
    );
    assert.deepEqual(
      thinkProviderConfig({ model: "gpt-4o-mini", provider: "open_ai" }),
      {
        model: "gpt-4o-mini",
        temperature: 0.5,
        type: "open_ai",
      }
    );
  });
});
