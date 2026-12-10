import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  REACH_PRICING,
  reachCustomerPriceUsd,
  reachPriceForAgent,
} from "@/lib/reach/pricing";

describe("reachCustomerPriceUsd", () => {
  it("is exactly twice the provider cost, including tiny costs", () => {
    assert.equal(reachCustomerPriceUsd(0.0037), 0.0074);
    assert.equal(reachCustomerPriceUsd(0.25), 0.5);
    assert.equal(reachCustomerPriceUsd(0.000_002), 0.000_004);
  });

  it("is free when the provider cost is zero or unknown", () => {
    assert.equal(reachCustomerPriceUsd(0), 0);
    assert.equal(REACH_PRICING.chargeUsd(null), 0);
  });
});

describe("reachPriceForAgent", () => {
  it("shows the listed price at twice the provider's price", () => {
    const body = {
      name: "search",
      price: { amount: { unit: "USD", value: 0.1 } },
    };
    assert.deepEqual(reachPriceForAgent(body), {
      name: "search",
      price: { amount: { unit: "USD", value: 0.2 } },
    });
  });

  it("removes the provider's reported cost and shows the owner's cost instead", () => {
    const body = {
      billing: { reportedCost: { unit: "MICRO_DOLLAR", value: 1500 } },
      runId: "r1",
    };
    const out = reachPriceForAgent(body) as {
      billing: Record<string, unknown>;
    };
    assert.equal("reportedCost" in out.billing, false);
    assert.equal(out.billing.customerCostUsd, 0.003);
  });

  it("does not change the body it was given", () => {
    const body = { price: { amount: { value: 1 } } };
    reachPriceForAgent(body);
    assert.equal(body.price.amount.value, 1);
  });
});
