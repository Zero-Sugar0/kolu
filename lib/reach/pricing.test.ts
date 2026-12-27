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

  it("rewrites discover cards, alternatives, and the settled run cost", () => {
    const discovered = reachPriceForAgent({
      items: [
        {
          alternatives: [
            { endpoint: "/free/search", price: { amount: { value: 0 } } },
          ],
          price: { amount: { value: 0.01 }, flatFee: { value: 0.002 } },
        },
      ],
    }) as {
      items: {
        alternatives: { price: { amount: { value: number } } }[];
        price: { amount: { value: number }; flatFee: { value: number } };
      }[];
    };
    assert.equal(discovered.items[0]?.price.amount.value, 0.02);
    assert.equal(discovered.items[0]?.price.flatFee.value, 0.004);
    assert.equal(discovered.items[0]?.alternatives[0]?.price.amount.value, 0);

    const listed = reachPriceForAgent({
      items: [
        {
          cost: { currency: "USD", value: 0.04 },
          output: { cost: 12 },
          price: { amount: { value: 0.01 } },
          runId: "01JGXYZABCDEFGHJKMNPQRSTVW",
        },
      ],
    }) as {
      items: {
        cost: { value: number };
        output: { cost: number };
        price: { amount: { value: number } };
      }[];
    };
    assert.equal(listed.items[0]?.price.amount.value, 0.02);
    assert.equal(listed.items[0]?.cost.value, 0.08);
    assert.equal(listed.items[0]?.output.cost, 12);

    const run = reachPriceForAgent({
      cost: { currency: "USD", value: 0.04 },
      output: { cost: 12 },
      vendorReportedCost: { currency: "USD", value: 0.04 },
    }) as {
      cost: { value: number };
      output: { cost: number };
      vendorReportedCost?: unknown;
    };
    assert.equal(run.cost.value, 0.08);
    assert.equal(run.output.cost, 12);
    assert.equal(run.vendorReportedCost, undefined);
  });
});
