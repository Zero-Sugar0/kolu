import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  configuredTopUpPacks,
  topUpPackForProductId,
  topUpsEnabled,
} from "./topup-packs";

describe("top-up packs", () => {
  it("stays off when the product env vars are unset", () => {
    assert.equal(topUpsEnabled({}), false);
    assert.deepEqual(configuredTopUpPacks({}), []);
  });

  it("maps a configured product to its credit pack", () => {
    const env = { POLAR_TOPUP_PRODUCT_3K: "prod_3k" };
    assert.equal(topUpsEnabled(env), true);
    assert.equal(topUpPackForProductId("prod_3k", env)?.credits, 3000);
    assert.equal(topUpPackForProductId("prod_other", env), null);
  });
});
