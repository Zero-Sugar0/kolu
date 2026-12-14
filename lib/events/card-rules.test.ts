import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  eventPollMs,
  humanTriggerName,
  isFinishedEventStatus,
} from "@/lib/events/card-rules";

describe("humanTriggerName", () => {
  it("turns a trigger slug into a readable label", () => {
    assert.equal(humanTriggerName("GMAIL_NEW_MESSAGE"), "Gmail new message");
    assert.equal(humanTriggerName("slack_message"), "Slack message");
  });
});

describe("event status", () => {
  it("finishes on processed and failed, and keeps following halted events", () => {
    assert.equal(isFinishedEventStatus("processed"), true);
    assert.equal(isFinishedEventStatus("failed"), true);
    assert.equal(isFinishedEventStatus("halted"), false);
    assert.equal(eventPollMs("processed"), 0);
    assert.equal(eventPollMs("halted"), 15_000);
  });
});
