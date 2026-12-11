import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  EXTRA_NUMBER_FEE_CENTS,
  extraNumberCents,
  extraNumbers,
  INCLUDED_NUMBERS,
  lapseAction,
} from "@/lib/voice/number-rules";

describe("number allowance", () => {
  it("includes one number and bills the rest", () => {
    assert.equal(INCLUDED_NUMBERS, 1);
    assert.deepEqual(extraNumbers(["first"]), []);
    assert.deepEqual(extraNumbers(["first", "second", "third"]), [
      "second",
      "third",
    ]);
  });

  it("charges each extra number its price plus the $0.25 fee, and nothing for the first", () => {
    assert.equal(EXTRA_NUMBER_FEE_CENTS, 25);
    assert.equal(extraNumberCents([{ priceCents: 500 }]), 0);
    assert.equal(
      extraNumberCents([
        { priceCents: 500 },
        { priceCents: 700 },
        { priceCents: 650 },
      ]),
      700 + 25 + 650 + 25
    );
  });
});

describe("lapsed extra numbers", () => {
  const now = new Date("2026-02-01T03:00:00Z");
  const DAY = 24 * 60 * 60 * 1000;

  it("starts the grace period the first time a lapse is seen", () => {
    assert.equal(lapseAction(null, now), "start");
  });

  it("keeps the number for 30 days, then releases it", () => {
    assert.equal(lapseAction(new Date(now.getTime() - 29 * DAY), now), "keep");
    assert.equal(
      lapseAction(new Date(now.getTime() - 30 * DAY), now),
      "release"
    );
    assert.equal(
      lapseAction(new Date(now.getTime() - 60 * DAY), now),
      "release"
    );
  });
});
