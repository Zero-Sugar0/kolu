import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { limitNotice, stoppedNotice } from "@/lib/workflows/event-notice";

describe("stoppedNotice", () => {
  it("says the credits ran out", () => {
    assert.match(
      stoppedNotice("Gmail", "Chat stopped: credits:chat"),
      /credits for this month are used up/
    );
  });

  it("gives a generic reason otherwise", () => {
    assert.match(stoppedNotice("Gmail", "boom"), /stopped with an error/);
  });
});

describe("limitNotice", () => {
  it("names the source and the reset", () => {
    const text = limitNotice("Slack");
    assert.match(text, /from Slack was not run/);
    assert.match(text, /resets/);
  });
});
