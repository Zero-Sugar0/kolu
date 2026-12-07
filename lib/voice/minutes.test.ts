import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { voiceMinutes, voiceSeconds } from "./minutes";

describe("voice minutes", () => {
  it("ignores a missing or empty duration", () => {
    assert.equal(voiceSeconds(undefined), 0);
    assert.equal(voiceSeconds("nope"), 0);
    assert.equal(voiceSeconds(-4), 0);
    assert.equal(voiceMinutes(0), 0);
  });

  it("rounds a connected call up to the next minute", () => {
    assert.equal(voiceSeconds("61.2"), 61);
    assert.equal(voiceMinutes(1), 1);
    assert.equal(voiceMinutes(60), 1);
    assert.equal(voiceMinutes(61), 2);
    assert.equal(voiceMinutes(180), 3);
  });
});
