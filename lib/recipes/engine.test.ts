import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { RECIPES } from "@/lib/recipes/catalog";
import { BUSINESS_RECIPES } from "@/lib/recipes/catalog-business";
import { BUSINESS6_RECIPES } from "@/lib/recipes/catalog-business-6";
import { nextRecipeRunAt } from "@/lib/recipes/next-run";
import { buildRecipePrompt } from "@/lib/recipes/rules";

describe("business catalog wiring", () => {
  it("ships the upgraded business recipes in RECIPES", () => {
    const shipped = RECIPES.find(
      (recipe) => recipe.id === BUSINESS_RECIPES[0]?.id
    );
    assert.ok(shipped?.trigger);
    assert.ok(shipped?.kpi);
    assert.ok(shipped?.approval);
    assert.ok(shipped?.escalation);
    const last = RECIPES.find(
      (recipe) => recipe.id === BUSINESS6_RECIPES[0]?.id
    );
    assert.ok(last?.trigger);
  });

  it("keeps existing recipe ids unique after the upgrade", () => {
    const ids = RECIPES.map((recipe) => recipe.id);
    assert.equal(new Set(ids).size, ids.length);
  });
});

describe("buildRecipePrompt business fields", () => {
  it("includes trigger, KPI, approval and escalation when present", () => {
    const recipe = RECIPES.find((item) => item.trigger);
    assert.ok(recipe);
    const prompt = buildRecipePrompt(recipe);
    assert.match(prompt, /Trigger:/);
    assert.match(prompt, /KPI:/);
    assert.match(prompt, /Approval:/);
    assert.match(prompt, /Escalation:/);
  });
});

describe("nextRecipeRunAt", () => {
  it("advances a daily schedule by one day", () => {
    const from = new Date("2026-12-25T09:00:00Z");
    assert.equal(
      nextRecipeRunAt("daily", from).toISOString(),
      "2026-12-26T09:00:00.000Z"
    );
  });

  it("clamps a monthly schedule to the last day of the next month", () => {
    assert.equal(
      nextRecipeRunAt(
        "monthly",
        new Date("2026-01-31T12:00:00Z")
      ).toISOString(),
      "2026-02-28T12:00:00.000Z"
    );
    assert.equal(
      nextRecipeRunAt(
        "monthly",
        new Date("2026-03-31T12:00:00Z")
      ).toISOString(),
      "2026-04-30T12:00:00.000Z"
    );
    assert.equal(
      nextRecipeRunAt(
        "monthly",
        new Date("2026-12-31T12:00:00Z")
      ).toISOString(),
      "2027-01-31T12:00:00.000Z"
    );
  });
});
