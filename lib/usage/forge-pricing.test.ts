import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  catalogCustomerChargeUsd,
  catalogProviderCap,
  forgeCustomerPriceUsd,
} from "@/lib/usage/rates";

describe("forgeCustomerPriceUsd", () => {
  it("charges twice the provider cost", () => {
    assert.ok(Math.abs(forgeCustomerPriceUsd(0.0245) - 0.049) < 1e-9);
  });

  it("charges exactly twice, even for a tiny call", () => {
    assert.ok(Math.abs(forgeCustomerPriceUsd(0.0002) - 0.0004) < 1e-12);
  });
});

describe("catalog credit", () => {
  it("does not spend credit when the provider charged nothing", () => {
    assert.equal(catalogCustomerChargeUsd(0), 0);
    assert.equal(catalogCustomerChargeUsd(null), 0);
  });

  it("stops calls once the included five dollars are gone", () => {
    assert.equal(catalogProviderCap(0, 0.5), null);
    assert.equal(catalogProviderCap(0.009, 0.5), null);
  });

  it("caps the provider price so the doubled charge still fits", () => {
    assert.equal(catalogProviderCap(0.2, 0.5), 0.1);
    assert.equal(catalogProviderCap(5, 0.5), 0.5);
  });

  it("turns an owner maxCostUsd into half that provider ceiling", () => {
    assert.equal(catalogProviderCap(5, 0.5 / 2), 0.25);
  });
});
