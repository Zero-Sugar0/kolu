import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  estimatedCostUsd,
  UNIT_COST_USD,
  USAGE_KINDS,
} from "@/lib/usage/rates";

describe("usage rates", () => {
  it("prices every charged kind, and counts plan-allowance kinds at zero", () => {
    // App calls and automations are limited by the plan's monthly allowance, not charged per unit.
    const counted = new Set(["app_call", "automation"]);
    for (const kind of USAGE_KINDS) {
      if (counted.has(kind)) {
        assert.equal(UNIT_COST_USD[kind], 0, kind);
      } else {
        assert.ok(UNIT_COST_USD[kind] > 0, kind);
      }
    }
  });

  it("multiplies the unit cost by the quantity", () => {
    assert.ok(Math.abs(estimatedCostUsd("voice_minute", 10) - 0.89) < 1e-9);
  });
});
