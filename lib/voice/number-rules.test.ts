import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  EXTRA_NUMBER_FEE_CENTS,
  extraNumberCents,
  extraNumbers,
  INCLUDED_NUMBERS,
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
