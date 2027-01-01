import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isStopCallingRequest,
  pendingStopCallingAnswer,
  STOP_CALLING_CONFIRM_QUESTION,
  stopCallingIntent,
  turnsAskToStopCalling,
} from "./stop-calling";

describe("stop-calling detection", () => {
  it("detects a clear request to stop being called", () => {
    assert.equal(isStopCallingRequest("Please stop calling me."), true);
    assert.equal(isStopCallingRequest("Do not contact me again."), true);
    assert.equal(isStopCallingRequest("Take me off your list."), true);
    assert.equal(isStopCallingRequest("Don't ever call me again."), true);
    assert.equal(isStopCallingRequest("Quit calling me."), true);
    assert.equal(isStopCallingRequest("Never call me again."), true);
    assert.equal(isStopCallingRequest("Stop phoning me."), true);
    assert.equal(isStopCallingRequest("Stop calling me now"), true);
    assert.equal(isStopCallingRequest("Stop calling me please"), true);
    assert.equal(isStopCallingRequest("Stop calling me anymore"), true);
    assert.equal(
      isStopCallingRequest("Stop calling me and remove me from your list"),
      true
    );
    assert.equal(
      isStopCallingRequest("Stop calling me names and never call me again"),
      true
    );
  });

  it("ignores ordinary call talk and the reported false positives", () => {
    assert.equal(isStopCallingRequest("Can you call me tomorrow?"), false);
    assert.equal(isStopCallingRequest("Thanks, goodbye."), false);
    assert.equal(stopCallingIntent("Don't call me until Friday."), "none");
    assert.equal(stopCallingIntent("Don't call it a problem."), "none");
    assert.equal(stopCallingIntent("Stop calling me names."), "confirm");
    assert.equal(stopCallingIntent("Don't call me names."), "confirm");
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
    assert.match(STOP_CALLING_CONFIRM_QUESTION, /stop calling you/);
  });

  it("counts ordinary yes replies and waits on anything else", () => {
    assert.equal(pendingStopCallingAnswer("Yes."), "stop");
    assert.equal(pendingStopCallingAnswer("Yes I do"), "stop");
    assert.equal(pendingStopCallingAnswer("yes please"), "stop");
    assert.equal(pendingStopCallingAnswer("yeah stop"), "stop");
    assert.equal(pendingStopCallingAnswer("please do"), "stop");
    assert.equal(pendingStopCallingAnswer("that's right"), "stop");
    assert.equal(pendingStopCallingAnswer("No."), "no");
    assert.equal(pendingStopCallingAnswer("Can you call tomorrow?"), "wait");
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
