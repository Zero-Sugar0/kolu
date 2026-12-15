import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { RECIPE_CATEGORIES, RECIPES } from "@/lib/recipes/catalog";
import {
  APPROVAL_LINE,
  allToolkitSlugs,
  buildRecipePrompt,
  filterRecipes,
  pageNumbers,
  paginate,
  recipeStats,
} from "@/lib/recipes/rules";

describe("catalogue", () => {
  it("has seven to twelve recipes in every category", () => {
    for (const category of RECIPE_CATEGORIES) {
      const count = RECIPES.filter(
        (recipe) => recipe.category === category.id
      ).length;
      assert.ok(count >= 7 && count <= 12, `${category.label} has ${count}`);
    }
  });

  it("gives every recipe a unique id, steps, apps and a summary", () => {
    const ids = RECIPES.map((recipe) => recipe.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const recipe of RECIPES) {
      assert.ok(recipe.steps.length >= 3, recipe.id);
      assert.ok(recipe.toolkits.length >= 1, recipe.id);
      assert.ok(recipe.summary.length > 0, recipe.id);
    }
  });
});

describe("buildRecipePrompt", () => {
  it("lists the task, the apps and the steps, and always asks before acting", () => {
    const [recipe] = RECIPES;
    const prompt = buildRecipePrompt(recipe);
    assert.match(prompt, new RegExp(`^TASK: ${recipe.title}`));
    assert.match(prompt, /Likely apps: /);
    assert.ok(prompt.includes(`  1. ${recipe.steps[0]}`));
    assert.ok(prompt.endsWith(APPROVAL_LINE));
  });
});

describe("filterRecipes", () => {
  it("filters by category and by search text", () => {
    assert.ok(
      filterRecipes({ category: "it" }).every(
        (recipe) => recipe.category === "it"
      )
    );
    assert.ok(
      filterRecipes({ query: "invoice" }).some(
        (recipe) => recipe.id === "invoice-chase"
      )
    );
    assert.equal(filterRecipes({ category: "it", query: "zzzz" }).length, 0);
  });
});

describe("recipeStats and allToolkitSlugs", () => {
  it("counts steps and apps, and lists each app slug once", () => {
    const [first] = RECIPES;
    const stats = recipeStats(first);
    assert.equal(stats.steps, first.steps.length);
    const slugs = allToolkitSlugs();
    assert.equal(new Set(slugs).size, slugs.length);
  });
});

describe("paginate", () => {
  it("gives one page of items, and clamps the page to the range", () => {
    const items = Array.from({ length: 30 }, (_, index) => index);
    const second = paginate(items, 2, 12);
    assert.equal(second.pageCount, 3);
    assert.equal(second.page, 2);
    assert.equal(second.items[0], 12);
    assert.equal(second.from, 13);
    assert.equal(second.to, 24);
    assert.equal(paginate(items, 99, 12).page, 3);
    assert.equal(paginate([], 1, 12).pageCount, 1);
  });
});

describe("pageNumbers", () => {
  it("shows every page when there are few, and gaps when there are many", () => {
    assert.deepEqual(pageNumbers(2, 4), [1, 2, 3, 4]);
    assert.deepEqual(pageNumbers(5, 10), [
      1,
      "gap-before-4",
      4,
      5,
      6,
      "gap-before-10",
      10,
    ]);
    assert.deepEqual(pageNumbers(1, 10), [1, 2, "gap-before-10", 10]);
  });
});
