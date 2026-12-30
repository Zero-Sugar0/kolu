import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isMachineAnswer, voicemailScript } from "@/lib/voice/amd-rules";

describe("AMD rules", () => {
  it("treats DetectMessageEnd machine results as voicemail", () => {
    assert.equal(isMachineAnswer("machine_end_beep"), true);
    assert.equal(isMachineAnswer("human"), false);
    assert.equal(isMachineAnswer("unknown"), false);
  });

  it("builds a short scripted voicemail", () => {
    assert.match(voicemailScript("the quote"), /the quote/);
  });
});
