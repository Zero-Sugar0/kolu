import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { unitFits } from "@/lib/usage/quota-rules";

describe("unitFits", () => {
  it("allows a unit below the limit", () => {
    assert.equal(unitFits(0, 1), true);
    assert.equal(unitFits(49, 50), true);
  });

  it("refuses at and past the limit", () => {
    assert.equal(unitFits(1, 1), false);
    assert.equal(unitFits(51, 50), false);
  });

  it("refuses when the plan has no allowance", () => {
    assert.equal(unitFits(0, 0), false);
  });
});
