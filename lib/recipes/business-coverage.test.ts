import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BUSINESS_RECIPES } from "@/lib/recipes/catalog-business";
import { BUSINESS2_RECIPES } from "@/lib/recipes/catalog-business-2";
import { BUSINESS3_RECIPES } from "@/lib/recipes/catalog-business-3";
import { BUSINESS4_RECIPES } from "@/lib/recipes/catalog-business-4";
import { BUSINESS5_RECIPES } from "@/lib/recipes/catalog-business-5";
import { BUSINESS6_RECIPES } from "@/lib/recipes/catalog-business-6";
import { INDUSTRY_RECIPES } from "@/lib/recipes/catalog-industry";

const UPGRADED = [
  ...BUSINESS_RECIPES,
  ...BUSINESS2_RECIPES,
  ...BUSINESS3_RECIPES,
  ...BUSINESS4_RECIPES,
  ...BUSINESS5_RECIPES,
  ...BUSINESS6_RECIPES,
];

describe("business upgrades", () => {
  it("replaces an existing first-draft recipe, never adds one", () => {
    const draftIds = new Set(INDUSTRY_RECIPES.map((recipe) => recipe.id));
    for (const recipe of UPGRADED) {
      assert.ok(
        draftIds.has(recipe.id),
        `${recipe.id} has no first-draft recipe to replace`
      );
    }
  });

  it("keeps every category within twenty recipes after the upgrade", () => {
    const counts = new Map<string, number>();
    for (const recipe of INDUSTRY_RECIPES) {
      counts.set(recipe.category, (counts.get(recipe.category) ?? 0) + 1);
    }
    for (const [category, count] of counts) {
      assert.ok(count <= 20, `${category} has ${count}`);
    }
  });

  it("gives each upgraded recipe the full standard", () => {
    for (const recipe of UPGRADED) {
      assert.ok(
        recipe.trigger && recipe.kpi && recipe.approval && recipe.escalation,
        recipe.id
      );
      assert.ok(
        recipe.steps.length >= 4,
        `${recipe.id} has ${recipe.steps.length} steps`
      );
    }
  });
});
