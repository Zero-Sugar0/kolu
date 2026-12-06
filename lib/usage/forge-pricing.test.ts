import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { forgeCustomerPriceUsd } from "@/lib/usage/rates";

describe("forgeCustomerPriceUsd", () => {
  it("charges twice the provider cost", () => {
    assert.ok(Math.abs(forgeCustomerPriceUsd(0.0245) - 0.049) < 1e-9);
  });

  it("never charges less than one cent", () => {
    assert.equal(forgeCustomerPriceUsd(0.0002), 0.01);
  });
});
