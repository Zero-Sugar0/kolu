import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  entitledPlan,
  planForProductId,
  subscriptionEventSchema,
} from "./subscription-events";

const env = {
  POLAR_PRODUCT_BUSINESS_ID: "prod_business",
  POLAR_PRODUCT_GROWTH_ID: "prod_growth",
  POLAR_PRODUCT_STARTER_ID: "prod_starter",
};

describe("planForProductId", () => {
  it("maps each configured product to its plan", () => {
    assert.equal(planForProductId("prod_starter", env), "starter");
    assert.equal(planForProductId("prod_growth", env), "growth");
    assert.equal(planForProductId("prod_business", env), "business");
  });

  it("returns null for products that are not ours", () => {
    assert.equal(planForProductId("prod_other", env), null);
    assert.equal(planForProductId("prod_starter", {}), null);
  });
});

describe("planForProductId test product", () => {
  it("gives the test product Starter access while it is configured", () => {
    assert.equal(
      planForProductId("prod_test", { POLAR_PRODUCT_TEST_ID: "prod_test" }),
      "starter"
    );
    assert.equal(planForProductId("prod_test", {}), null);
  });
});

describe("entitledPlan", () => {
  it("grants the plan while active or trialing", () => {
    assert.equal(entitledPlan("growth", "active"), "growth");
    assert.equal(entitledPlan("starter", "trialing"), "starter");
  });

  it("grants nothing once the subscription has ended", () => {
    assert.equal(entitledPlan("growth", "canceled"), null);
    assert.equal(entitledPlan("growth", "revoked"), null);
    assert.equal(entitledPlan("growth", "past_due"), null);
  });

  it("grants nothing without a plan or status", () => {
    assert.equal(entitledPlan(null, "active"), null);
    assert.equal(entitledPlan("growth", null), null);
  });
});

describe("subscriptionEventSchema", () => {
  const base = {
    data: {
      customer: { external_id: "11111111-1111-4111-8111-111111111111" },
      id: "sub_1",
      product_id: "prod_growth",
      status: "active",
    },
    timestamp: "2026-12-08T08:00:00Z",
    type: "subscription.active",
  };

  it("reads the fields the app uses and ignores the rest", () => {
    const parsed = subscriptionEventSchema.parse({ ...base, extra: 1 });
    assert.equal(
      parsed.data.customer?.external_id,
      base.data.customer.external_id
    );
    assert.ok(parsed.timestamp instanceof Date);
  });

  it("rejects an event without a product", () => {
    const { product_id: _, ...data } = base.data;
    assert.equal(
      subscriptionEventSchema.safeParse({ ...base, data }).success,
      false
    );
  });
});

describe("subscription period fields", () => {
  it("reads period end, cancellation and trial end, and accepts nulls", () => {
    const parsed = subscriptionEventSchema.parse({
      data: {
        cancel_at_period_end: true,
        current_period_end: "2027-01-08T00:00:00Z",
        id: "sub_2",
        product_id: "prod_growth",
        status: "active",
        trial_end: null,
      },
      timestamp: "2026-12-08T08:00:00Z",
      type: "subscription.updated",
    });
    assert.equal(parsed.data.cancel_at_period_end, true);
    assert.equal(parsed.data.current_period_end, "2027-01-08T00:00:00Z");
    assert.equal(parsed.data.trial_end, null);
  });
});
