import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_CONTEXT_CHARS,
  prepareDecisionState,
} from "@/lib/decisions/context";

describe("prepareDecisionState", () => {
  it("keeps ordinary inputs unchanged and does not enable long context", () => {
    const prepared = prepareDecisionState("short task", 4000);
    assert.equal(prepared.state, "short task");
    assert.equal(prepared.longContext, false);
  });

  it("sends a large input without the old silent truncation", () => {
    const text = "a".repeat(9000);
    const prepared = prepareDecisionState(text, 4000);
    assert.equal(prepared.state.length, 9000);
    assert.equal(prepared.longContext, false);
  });

  it("enables long context only past the default window", () => {
    const text = "b".repeat(DEFAULT_CONTEXT_CHARS + 10);
    const prepared = prepareDecisionState(text, 4000);
    assert.equal(prepared.longContext, true);
  });
});
