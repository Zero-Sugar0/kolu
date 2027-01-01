import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isStopCallingRequest, turnsAskToStopCalling } from "./stop-calling";

describe("stop-calling detection", () => {
  it("detects a clear request to stop being called", () => {
    assert.equal(isStopCallingRequest("Please stop calling me."), true);
    assert.equal(isStopCallingRequest("Do not contact me again."), true);
    assert.equal(isStopCallingRequest("Take me off your list."), true);
  });

  it("ignores ordinary call talk", () => {
    assert.equal(isStopCallingRequest("Can you call me tomorrow?"), false);
    assert.equal(isStopCallingRequest("Thanks, goodbye."), false);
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
