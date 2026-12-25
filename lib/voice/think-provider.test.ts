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

  it("sends temperature for Anthropic and OpenAI managed models", () => {
    assert.equal(
      thinkProviderConfig({
        model: "claude-sonnet-5-5",
        provider: "anthropic",
      }).temperature,
      0.5
    );
    assert.equal(
      thinkProviderConfig({ model: "gpt-6-luna", provider: "open_ai" }).type,
      "open_ai"
    );
  });
});
