import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  billingPeriod,
  creditCostFor,
  creditMultiplierLabel,
  modelAllowedOnPlan,
  monthsBefore,
} from "@/lib/billing/credit-rules";

describe("credit costs", () => {
  it("charges by tier", () => {
    assert.equal(creditCostFor("openai/gpt-6-luna"), 1);
    assert.equal(creditCostFor("spacexai/grok-4.7"), 7);
    assert.equal(creditCostFor("anthropic/claude-opus-5.5"), 14);
  });

  it("denies models that are not priced", () => {
    assert.equal(creditCostFor("openai/gpt-6-astra"), null);
    assert.equal(creditCostFor("openai/gpt-6.2-astra"), 27);
    assert.equal(creditCostFor("moonshotai/kimi-k2.5"), null);
  });
});

describe("plan allowances", () => {
  it("gives Starter cheap and mid models, not premium or frontier", () => {
    assert.equal(modelAllowedOnPlan("openai/gpt-6-luna", "starter"), true);
    assert.equal(modelAllowedOnPlan("spacexai/grok-4.7", "starter"), true);
    assert.equal(
      modelAllowedOnPlan("moonshotai/kimi-k3.1-pro", "starter"),
      true
    );
    assert.equal(
      modelAllowedOnPlan("anthropic/claude-opus-5.5", "starter"),
      false
    );
    assert.equal(modelAllowedOnPlan("openai/gpt-6.2-astra", "starter"), false);
  });

  it("gives Growth and Business every priced tier", () => {
    assert.equal(modelAllowedOnPlan("google/gemini-4-argon", "growth"), true);
    assert.equal(
      modelAllowedOnPlan("anthropic/claude-opus-5.5", "business"),
      true
    );
    assert.equal(modelAllowedOnPlan("openai/gpt-6.3-astra", "business"), true);
    assert.equal(modelAllowedOnPlan("openai/gpt-6.3-astra", "growth"), false);
  });
});

describe("selector multipliers", () => {
  it("labels costlier models and leaves cheap ones unlabeled", () => {
    assert.equal(creditMultiplierLabel("openai/gpt-6-luna"), null);
    assert.equal(creditMultiplierLabel("spacexai/grok-4.7"), "7×");
    assert.equal(creditMultiplierLabel("anthropic/claude-opus-5.5"), "14×");
    assert.equal(creditMultiplierLabel("openai/gpt-6.2-astra"), "27×");
  });
});

describe("billing cycle", () => {
  it("starts the credits on the day the subscription started", () => {
    // Subscribed on the 20th: the pool opens on the 20th and resets on the 20th.
    const period = billingPeriod(
      new Date("2026-12-20T09:15:00Z"),
      new Date("2027-01-20T09:15:00Z")
    );
    assert.equal(period?.periodStart.toISOString(), "2026-12-20T09:15:00.000Z");
    assert.equal(period?.resetsAt.toISOString(), "2027-01-20T09:15:00.000Z");
  });

  it("does not reset on the 1st for a subscriber who started on the 20th", () => {
    const period = billingPeriod(
      new Date("2026-12-20T00:00:00Z"),
      new Date("2027-01-20T00:00:00Z")
    );
    assert.notEqual(period?.periodStart.getUTCDate(), 1);
  });

  it("has no cycle without a renewal date, so no credits", () => {
    assert.equal(billingPeriod(null, null), null);
  });

  it("gives a row stored before cycle starts a start one month before the renewal", () => {
    const period = billingPeriod(null, new Date("2027-01-05T00:00:00Z"));
    assert.equal(period?.periodStart.toISOString(), "2026-12-05T00:00:00.000Z");
  });
});

describe("monthsBefore", () => {
  it("clamps the 31st to the last day of a shorter month", () => {
    assert.equal(
      monthsBefore(new Date("2027-03-31T00:00:00Z"), 1).toISOString(),
      "2027-02-28T00:00:00.000Z"
    );
  });

  it("uses the leap day in a leap year", () => {
    assert.equal(
      monthsBefore(new Date("2028-03-31T00:00:00Z"), 1).toISOString(),
      "2028-02-29T00:00:00.000Z"
    );
  });

  it("rolls back across the year boundary", () => {
    assert.equal(
      monthsBefore(new Date("2027-01-15T00:00:00Z"), 1).toISOString(),
      "2026-12-15T00:00:00.000Z"
    );
  });
});
