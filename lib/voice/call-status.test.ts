import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isTerminal, mapTwilioStatus } from "./call-status";

describe("mapTwilioStatus", () => {
  it("maps the final statuses Twilio reports", () => {
    assert.equal(mapTwilioStatus("completed")?.status, "completed");
    assert.equal(mapTwilioStatus("no-answer")?.status, "no_answer");
    assert.equal(mapTwilioStatus("busy")?.status, "busy");
    assert.equal(mapTwilioStatus("failed")?.status, "failed");
    assert.equal(mapTwilioStatus("canceled")?.status, "failed");
  });

  it("ignores in-between and unknown statuses", () => {
    assert.equal(mapTwilioStatus("ringing"), null);
    assert.equal(mapTwilioStatus("in-progress"), null);
    assert.equal(mapTwilioStatus("something-new"), null);
  });

  it("treats only the final statuses as terminal", () => {
    assert.equal(isTerminal("completed"), true);
    assert.equal(isTerminal("no_answer"), true);
    assert.equal(isTerminal("queued"), false);
    assert.equal(isTerminal("in_progress"), false);
  });
});
