import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  DEFAULT_CHAT_MODEL,
  FREE_CHAT_MODEL,
  unattendedModelId,
} from "@/lib/ai/models";

const saved = process.env.UNATTENDED_CHAT_MODEL;

describe("production models", () => {
  afterEach(() => {
    if (saved === undefined) {
      delete process.env.UNATTENDED_CHAT_MODEL;
    } else {
      process.env.UNATTENDED_CHAT_MODEL = saved;
    }
  });

  it("defaults chat and unattended work to GPT-6 Luna, not the free test model", () => {
    delete process.env.UNATTENDED_CHAT_MODEL;
    assert.equal(DEFAULT_CHAT_MODEL, "openai/gpt-6-luna");
    assert.equal(unattendedModelId(), "openai/gpt-6-luna");
    assert.notEqual(DEFAULT_CHAT_MODEL, FREE_CHAT_MODEL);
  });

  it("honours a registry override for unattended loops", () => {
    process.env.UNATTENDED_CHAT_MODEL = "anthropic/claude-sonnet-5.6";
    assert.equal(unattendedModelId(), "anthropic/claude-sonnet-5.6");
  });
});
