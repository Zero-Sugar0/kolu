import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isStopCallingRequest,
  isStopCallingYes,
  stopCallingIntent,
  turnsAskToStopCalling,
} from "./stop-calling";
import { STOP_CALLING_CASES } from "./stop-calling.fixture";

describe("stop-calling detection", () => {
  it("matches the stop-calling phrase table", () => {
    for (const row of STOP_CALLING_CASES) {
      const intent = stopCallingIntent(row.phrase);
      if (row.intent === "not-stop") {
        assert.notEqual(intent, "stop", row.phrase);
        assert.notEqual(intent, "none", row.phrase);
        continue;
      }
      if (row.intent === "at-least-confirm") {
        assert.notEqual(intent, "none", row.phrase);
        continue;
      }
      assert.equal(intent, row.intent, row.phrase);
    }
  });

  it("never returns none when an opt-out cue sits near a contact word", () => {
    for (const row of STOP_CALLING_CASES) {
      if (row.intent === "none") {
        continue;
      }
      assert.notEqual(stopCallingIntent(row.phrase), "none", row.phrase);
    }
  });

  it("accepts short yes replies and rejects an unrelated yes", () => {
    for (const phrase of [
      "Yes.",
      "Yes I do",
      "yes please",
      "yeah stop",
      "please do",
      "that's right",
      "sure",
      "absolutely",
    ]) {
      assert.equal(isStopCallingYes(phrase), true, phrase);
    }
    assert.equal(isStopCallingYes("Yes, 3pm works"), false);
    assert.equal(isStopCallingYes("yes, send the brochure"), false);
    assert.equal(isStopCallingRequest("Yes, 3pm works"), false);
  });

  it("only treats the caller's own words as the request", () => {
    assert.equal(
      turnsAskToStopCalling([
        { role: "assistant", text: "I will stop calling." },
        { role: "user", text: "Please stop calling." },
      ]),
      true
    );
    assert.equal(
      turnsAskToStopCalling([
        { role: "assistant", text: "Please stop calling." },
      ]),
      false
    );
  });
});
