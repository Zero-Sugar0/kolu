import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contactDecision } from "@/lib/autopilot/rules";

describe("autopilot pre-send contact rules", () => {
  it("blocks a fourth touch before any send", () => {
    const decision = contactDecision({
      channelAddress: "lead@example.com",
      lastSentAt: new Date("2026-12-01T00:00:00Z"),
      now: new Date("2026-12-25T00:00:00Z"),
      status: "contacted",
      touches: 3,
    });
    assert.equal(decision.allowed, false);
  });

  it("blocks a send inside the cooldown window", () => {
    const decision = contactDecision({
      channelAddress: "lead@example.com",
      lastSentAt: new Date("2026-12-24T00:00:00Z"),
      now: new Date("2026-12-25T00:00:00Z"),
      status: "contacted",
      touches: 1,
    });
    assert.equal(decision.allowed, false);
  });
});
