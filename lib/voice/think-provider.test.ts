import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  anthropicRejectsTemperature,
  thinkProviderConfig,
} from "@/lib/voice/think-provider";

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

  it("omits temperature for Claude 5-generation Anthropic models", () => {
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
    assert.equal(
      "temperature" in
        thinkProviderConfig({
          model: "claude-sonnet-5",
          provider: "anthropic",
        }),
      false
    );
    assert.equal(
      "temperature" in
        thinkProviderConfig({
          model: "claude-sonnet-5-5",
          provider: "anthropic",
        }),
      false
    );
  });

  it("keeps temperature for Claude 4.x Anthropic models", () => {
    assert.equal(
      thinkProviderConfig({
        model: "claude-haiku-4-5",
        provider: "anthropic",
      }).temperature,
      0.5
    );
    assert.equal(
      thinkProviderConfig({
        model: "claude-sonnet-4-6",
        provider: "anthropic",
      }).temperature,
      0.5
    );
  });

  it("sends temperature for OpenAI managed models", () => {
    assert.equal(
      thinkProviderConfig({ model: "gpt-6-luna", provider: "open_ai" }).type,
      "open_ai"
    );
    assert.equal(
      thinkProviderConfig({ model: "gpt-6-luna", provider: "open_ai" })
        .temperature,
      0.5
    );
  });
});

describe("anthropicRejectsTemperature", () => {
  it("matches the verified Claude 5 models and the 5-generation family", () => {
    assert.equal(anthropicRejectsTemperature("claude-haiku-5-5"), true);
    assert.equal(anthropicRejectsTemperature("claude-sonnet-5"), true);
    assert.equal(anthropicRejectsTemperature("claude-sonnet-5-5"), true);
    assert.equal(anthropicRejectsTemperature("claude-opus-5"), true);
    assert.equal(anthropicRejectsTemperature("claude-opus-5-5"), true);
  });

  it("does not match Claude 4.x models", () => {
    assert.equal(anthropicRejectsTemperature("claude-haiku-4-5"), false);
    assert.equal(anthropicRejectsTemperature("claude-sonnet-4-6"), false);
  });
});
