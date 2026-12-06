import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  estimatedCostUsd,
  UNIT_COST_USD,
  USAGE_KINDS,
} from "@/lib/usage/rates";

describe("usage rates", () => {
  it("prices every kind", () => {
    for (const kind of USAGE_KINDS) {
      assert.ok(UNIT_COST_USD[kind] > 0, kind);
    }
  });

  it("multiplies the unit cost by the quantity", () => {
    assert.ok(Math.abs(estimatedCostUsd("voice_minute", 10) - 0.89) < 1e-9);
  });
});
