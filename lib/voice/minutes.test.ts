import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { connectedSeconds, voiceMinutes, voiceSeconds } from "./minutes";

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

describe("connectedSeconds", () => {
  const started = new Date("2026-12-25T10:00:00Z");
  it("bills nothing for a call that never connected", () => {
    assert.equal(
      connectedSeconds({
        claimedAt: null,
        startedAt: started,
        twilioSeconds: "300",
      }),
      0
    );
  });
  it("takes the hold time off Twilio's total", () => {
    // Twilio counted 300s; the stream opened 120s after the call started.
    const claimedAt = new Date(started.getTime() + 120_000);
    assert.equal(
      connectedSeconds({ claimedAt, startedAt: started, twilioSeconds: "300" }),
      180
    );
  });
  it("never goes below zero", () => {
    const claimedAt = new Date(started.getTime() + 400_000);
    assert.equal(
      connectedSeconds({ claimedAt, startedAt: started, twilioSeconds: "300" }),
      0
    );
  });
  it("counts the whole call when there was no wait", () => {
    assert.equal(
      connectedSeconds({
        claimedAt: started,
        startedAt: started,
        twilioSeconds: "95",
      }),
      95
    );
  });
});
