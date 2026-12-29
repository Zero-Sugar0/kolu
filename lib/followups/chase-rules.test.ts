import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  chainDelaySeconds,
  chaseDelayDays,
  chaseTimerKey,
  commitmentIsClosed,
  DEFAULT_FOLLOWUP_TIME_ZONE,
  isBusinessHours,
  loopIsComplete,
  nextBusinessInstant,
  ownerTimeZone,
} from "@/lib/followups/chase-rules";

describe("chase rules", () => {
  it("builds the idempotent timer key", () => {
    assert.equal(
      chaseTimerKey("meeting:abc", "meeting:abc:0", "pre_due"),
      "meeting:abc:meeting:abc:0:pre_due"
    );
  });

  it("uses the standard cadence of 1 then 3 days", () => {
    assert.equal(chaseDelayDays("standard", 1), 1);
    assert.equal(chaseDelayDays("standard", 2), 3);
  });

  it("defaults an unset time zone to Africa/Accra", () => {
    assert.equal(ownerTimeZone(null), DEFAULT_FOLLOWUP_TIME_ZONE);
  });

  it("does not treat Saturday as business hours", () => {
    const saturday = new Date("2026-12-26T10:00:00.000Z");
    assert.equal(isBusinessHours(saturday, "Africa/Accra"), false);
    const next = nextBusinessInstant(saturday, "Africa/Accra");
    assert.equal(isBusinessHours(next, "Africa/Accra"), true);
  });

  it("chains waits longer than 7 days", () => {
    assert.equal(chainDelaySeconds(8 * 24 * 60 * 60) !== null, true);
    assert.equal(chainDelaySeconds(60), null);
  });

  it("treats a done linked task as closed", () => {
    assert.equal(
      commitmentIsClosed({ status: "open", taskStatus: "done" }),
      true
    );
  });

  it("closes the loop only when escalations are acknowledged", () => {
    assert.equal(
      loopIsComplete([{ acknowledgedAt: null, status: "escalated" }]),
      false
    );
    assert.equal(
      loopIsComplete([{ acknowledgedAt: new Date(), status: "escalated" }]),
      true
    );
  });
});
