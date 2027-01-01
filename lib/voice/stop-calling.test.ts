import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isStopCallingRequest,
  stopCallingIntent,
  turnsAskToStopCalling,
} from "./stop-calling";

describe("stop-calling detection", () => {
  it("detects a clear request to stop being called", () => {
    assert.equal(isStopCallingRequest("Please stop calling me."), true);
    assert.equal(isStopCallingRequest("Do not contact me again."), true);
    assert.equal(isStopCallingRequest("Take me off your list."), true);
  });

  it("ignores ordinary call talk and the reported false positives", () => {
    assert.equal(isStopCallingRequest("Can you call me tomorrow?"), false);
    assert.equal(isStopCallingRequest("Thanks, goodbye."), false);
    assert.equal(stopCallingIntent("Don't call me until Friday."), "none");
    assert.equal(stopCallingIntent("Don't call it a problem."), "none");
    assert.equal(
      stopCallingIntent("Please remove me from the Tuesday meeting."),
      "none"
    );
    assert.equal(stopCallingIntent("Take me off speaker."), "none");
    assert.equal(
      stopCallingIntent("Please unsubscribe me from the newsletter."),
      "none"
    );
    assert.equal(
      stopCallingIntent('They said "stop calling" as a joke.'),
      "none"
    );
    assert.equal(stopCallingIntent("I didn't say stop calling."), "none");
  });

  it("asks for confirmation when the phrase is unclear", () => {
    assert.equal(stopCallingIntent("Please remove me."), "confirm");
    assert.equal(isStopCallingRequest("Please remove me."), false);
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
