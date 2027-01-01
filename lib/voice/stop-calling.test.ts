import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isStopCallingRequest,
  isStopCallingYes,
  stopCallingIntent,
  turnsAskToStopCalling,
} from "./stop-calling";

describe("stop-calling detection", () => {
  it("treats only unambiguous permanent requests as a clear stop", () => {
    for (const phrase of [
      "Please stop calling me.",
      "Stop calling me now",
      "Stop calling me please",
      "Stop calling me anymore",
      "Quit calling me.",
      "Stop phoning me.",
      "Don't ever call me again.",
      "Never call me again.",
      "never call us again",
      "don't you ever call me again",
      "I don't want you to call me again",
      "no more calls please",
      "remove my number",
      "never call again",
      "take me off speaker and stop calling me",
      "Stop calling me names and never call me again",
      "Don’t call me again",
      "Unsubscribe me from your calls",
      "Please don't call me",
      "Never call me",
      "Don't call this number again",
      "opt me out of your calls",
      "remove me from your calls",
    ]) {
      assert.equal(stopCallingIntent(phrase), "stop", phrase);
    }
  });

  it("asks about temporary, partial, or unclear contact requests", () => {
    for (const phrase of [
      "don't call me tomorrow",
      "never call me at night",
      "don't call me back",
      "Don't call me until Friday.",
      "Stop calling me names.",
      "Don't call me names.",
      "Please remove me.",
      "Stop calling me tomorrow",
      "Stop calling me back",
      "No more calls today",
    ]) {
      assert.equal(stopCallingIntent(phrase), "confirm", phrase);
    }
  });

  it("returns none when the phrase is not a request to stop contact", () => {
    assert.equal(stopCallingIntent("stop calling it a failure"), "none");
    assert.equal(stopCallingIntent("Don't call it a problem."), "none");
    assert.equal(stopCallingIntent("Take me off speaker."), "none");
    assert.equal(stopCallingIntent("Thanks, goodbye."), "none");
    assert.equal(stopCallingIntent("Can you call me tomorrow?"), "none");
    assert.equal(stopCallingIntent("My number is 555"), "none");
    assert.equal(stopCallingIntent("I didn't say stop calling me"), "none");
    assert.equal(stopCallingIntent('She said "stop calling me"'), "none");
    assert.equal(
      stopCallingIntent("Please remove me from the Tuesday meeting."),
      "none"
    );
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
