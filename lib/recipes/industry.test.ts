import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  INDUSTRY_CATEGORIES,
  INDUSTRY_RECIPES,
} from "@/lib/recipes/catalog-industry";
import { COMPOSIO_TOOLKIT_NAMES } from "@/lib/recipes/composio-toolkits";

const KNOWN = new Set(COMPOSIO_TOOLKIT_NAMES.map((name) => name.toLowerCase()));
const slugOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

describe("industry recipes", () => {
  it("has 500 recipes in 25 business types", () => {
    assert.equal(INDUSTRY_RECIPES.length, 500);
    assert.equal(INDUSTRY_CATEGORIES.length, 25);
  });

  it("keeps every business type within the five-to-twenty rule", () => {
    for (const category of INDUSTRY_CATEGORIES) {
      const count = INDUSTRY_RECIPES.filter(
        (recipe) => recipe.category === category.id
      ).length;
      assert.ok(count >= 5 && count <= 20, `${category.label} has ${count}`);
    }
  });

  it("uses only toolkits that exist in Composio's full list", () => {
    for (const recipe of INDUSTRY_RECIPES) {
      for (const toolkit of recipe.toolkits) {
        assert.ok(
          KNOWN.has(toolkit.name.toLowerCase()),
          `${recipe.id} uses ${toolkit.name}`
        );
        assert.equal(
          toolkit.slug,
          slugOf(toolkit.name),
          `${recipe.id} slug for ${toolkit.name}`
        );
      }
    }
  });

  it("gives every recipe a unique id, three or more steps, one to seven apps and a summary", () => {
    const ids = INDUSTRY_RECIPES.map((recipe) => recipe.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const recipe of INDUSTRY_RECIPES) {
      assert.ok(recipe.steps.length >= 3, recipe.id);
      assert.ok(
        recipe.toolkits.length >= 1 && recipe.toolkits.length <= 7,
        recipe.id
      );
      assert.ok(recipe.summary.length > 0, recipe.id);
    }
  });
});
