import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { RECIPES } from "@/lib/recipes/catalog";
import {
  buildMissionPrompt,
  buildScheduledPrompt,
  SCHEDULE_OPTIONS,
  scheduleOption,
} from "@/lib/recipes/schedule";

describe("scheduled recipes", () => {
  it("offers the rhythms the owner asked for", () => {
    const labels = SCHEDULE_OPTIONS.map((option) => option.label);
    assert.ok(labels.includes("Every day"));
    assert.ok(labels.includes("Every 3 days"));
    assert.ok(labels.includes("Twice a week"));
    assert.equal(scheduleOption("nope"), null);
  });

  it("asks for a recurring timer, carries the full recipe, and does not run it now", () => {
    const [recipe] = RECIPES;
    const prompt = buildScheduledPrompt(recipe, SCHEDULE_OPTIONS[0]);
    assert.match(prompt, /recurring timer/);
    assert.match(prompt, /every day/);
    assert.match(prompt, /do not run the recipe now/);
    assert.ok(prompt.includes(`TASK: ${recipe.title}`));
  });
});

describe("mission recipes", () => {
  it("asks for a mission with the plan set first, and carries the recipe", () => {
    const [recipe] = RECIPES;
    const prompt = buildMissionPrompt(recipe);
    assert.match(prompt, /mission/);
    assert.match(prompt, /missionPlan/);
    assert.ok(prompt.includes(`TASK: ${recipe.title}`));
  });
});
