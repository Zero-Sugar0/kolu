import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { budgetDecision, estimateCostCents } from "@/lib/autopilot/budget";

describe("estimateCostCents", () => {
  it("prices input and output tokens, rounding up", () => {
    assert.equal(
      estimateCostCents({ inputTokens: 1_000_000, outputTokens: 0 }),
      100
    );
    assert.equal(
      estimateCostCents({ inputTokens: 0, outputTokens: 1_000_000 }),
      400
    );
    assert.equal(estimateCostCents({ inputTokens: 1, outputTokens: 1 }), 1);
    assert.equal(estimateCostCents(undefined), 0);
  });
});

describe("budgetDecision", () => {
  it("refuses when no budget is set", () => {
    assert.equal(
      budgetDecision({ budgetCents: 0, spentCents: 0 }).allowed,
      false
    );
  });
  it("allows spending while under the budget, and refuses once it is used up", () => {
    assert.equal(
      budgetDecision({ budgetCents: 500, spentCents: 499 }).allowed,
      true
    );
    assert.equal(
      budgetDecision({ budgetCents: 500, spentCents: 500 }).allowed,
      false
    );
  });
});
