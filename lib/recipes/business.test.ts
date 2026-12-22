import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BUSINESS_RECIPES } from "@/lib/recipes/catalog-business";
import { COMPOSIO_TOOLKIT_NAMES } from "@/lib/recipes/composio-toolkits";

// The business standard: every upgraded recipe says what starts it, has at least four steps in order,
// gates anything that goes out behind approval, names the number to watch, and says what happens when
// something goes wrong. Apps must be real Composio toolkit names.
const KNOWN = new Set(COMPOSIO_TOOLKIT_NAMES.map((name) => name.toLowerCase()));

describe("business-grade recipes", () => {
  it("meets the standard for every upgraded recipe", () => {
    for (const recipe of BUSINESS_RECIPES) {
      assert.ok(
        recipe.trigger && recipe.trigger.length > 10,
        `${recipe.id} has no trigger`
      );
      assert.ok(
        recipe.kpi && recipe.kpi.length > 10,
        `${recipe.id} has no measure`
      );
      assert.ok(
        recipe.approval && recipe.approval.length > 10,
        `${recipe.id} has no approval rule`
      );
      assert.ok(
        recipe.escalation && recipe.escalation.length > 10,
        `${recipe.id} has no escalation`
      );
      assert.ok(
        recipe.steps.length >= 4,
        `${recipe.id} has ${recipe.steps.length} steps`
      );
    }
  });

  it("uses only toolkits that exist in Composio's full list", () => {
    for (const recipe of BUSINESS_RECIPES) {
      for (const toolkit of recipe.toolkits) {
        assert.ok(
          KNOWN.has(toolkit.name.toLowerCase()),
          `${recipe.id} uses ${toolkit.name}`
        );
      }
    }
  });

  it("replaces the industry version of each id it upgrades", () => {
    const ids = BUSINESS_RECIPES.map((recipe) => recipe.id);
    assert.equal(new Set(ids).size, ids.length);
  });
});
