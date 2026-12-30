import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  forgeChargeUsd,
  forgePriceForAgent,
  ownerCapToProviderUsd,
} from "./pricing";

describe("forgeChargeUsd", () => {
  it("is exactly twice the provider cost, including tiny costs", () => {
    assert.equal(forgeChargeUsd(0.0037), 0.0074);
    assert.equal(forgeChargeUsd(0.000_002), 0.000_004);
  });

  it("is free when the provider cost is zero or unknown", () => {
    assert.equal(forgeChargeUsd(0), 0);
    assert.equal(forgeChargeUsd(null), 0);
  });
});

describe("ownerCapToProviderUsd", () => {
  it("treats the owner cap as twice the provider ceiling", () => {
    assert.equal(ownerCapToProviderUsd(0.5), 0.25);
    assert.equal(ownerCapToProviderUsd(5), 2.5);
  });
});

describe("forgePriceForAgent", () => {
  it("doubles catalog USD prices and leaves credit values alone", () => {
    const body = {
      cost: { currency: "credit", usd: 0.01, value: 1 },
      usd_per_call: 0.02,
    };
    assert.deepEqual(forgePriceForAgent(body), {
      cost: { currency: "credit", usd: 0.02, value: 1 },
      usd_per_call: 0.04,
    });
  });

  it("doubles a USD cost value and a price sentence", () => {
    const body = {
      cost: { currency: "USD", usd: 0.1, value: 0.1 },
      price: "About $0.10 per call",
      usd_range: { max: 0.2, min: 0.05 },
    };
    assert.deepEqual(forgePriceForAgent(body), {
      cost: { currency: "USD", usd: 0.2, value: 0.2 },
      price: "About $0.2 per call",
      usd_range: { max: 0.4, min: 0.1 },
    });
  });

  it("does not change the body it was given", () => {
    const body = { cost: { usd: 1 } };
    forgePriceForAgent(body);
    assert.equal(body.cost.usd, 1);
  });
});
