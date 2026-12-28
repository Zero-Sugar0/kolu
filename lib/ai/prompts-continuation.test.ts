import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  continuationPrompt,
  systemPrompt,
  withContinuationInstruction,
} from "@/lib/ai/prompts";

const hints = {
  city: "Accra",
  country: "GH",
  latitude: 5.6,
  longitude: -0.2,
} as never;

describe("continuation instruction", () => {
  it("appends the instruction on approval or questionnaire continuation turns", () => {
    const prompt = withContinuationInstruction("Base prompt.", true);
    assert.ok(prompt.startsWith("Base prompt."));
    assert.ok(prompt.includes(continuationPrompt));
    assert.match(prompt, /just answered the pending approval or question/);
    assert.match(
      prompt,
      /Continue directly from the new tool result or answer/
    );
    assert.match(
      prompt,
      /Do not repeat or restate your previous status message or earlier reply/
    );
  });

  it("omits the instruction on regular turns", () => {
    const prompt = withContinuationInstruction("Base prompt.", false);
    assert.equal(prompt, "Base prompt.");
    assert.equal(prompt.includes(continuationPrompt), false);
  });

  it("keeps the instruction out of the default system prompt", () => {
    const prompt = systemPrompt({
      hasAppsTools: true,
      requestHints: hints,
      supportsTools: true,
    });
    assert.equal(prompt.includes(continuationPrompt), false);
  });
});
