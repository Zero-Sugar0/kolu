import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { RECIPES } from "@/lib/recipes/catalog";
import { getUseCase, RECIPE_COUNT, USE_CASES } from "@/lib/site/use-cases";

describe("use cases", () => {
  it("lists the ten businesses with unique slugs", () => {
    assert.equal(USE_CASES.length, 10);
    const slugs = new Set(USE_CASES.map((item) => item.slug));
    assert.equal(slugs.size, 10);
    assert.ok(getUseCase("hvac"));
    assert.ok(getUseCase("dental-practice"));
    assert.ok(getUseCase("marketing-agency"));
  });

  it("states the live recipe count", () => {
    assert.equal(RECIPE_COUNT, RECIPES.length);
  });

  it("keeps approval copy aligned with the real modes", () => {
    for (const item of USE_CASES) {
      const text = item.approval.join(" ");
      assert.match(text, /approval mode|Always ask|Approve for me/);
    }
  });
});
