// Pure helpers for recipes: the prompt the agent receives, the stats shown on a card, and filtering.
// Tested, so every recipe reads the same way.

import { RECIPE_CATEGORIES, RECIPES, type Recipe } from "@/lib/recipes/catalog";

export const APPROVAL_LINE =
  "Ask me before any action that sends messages or modifies data in a connected app.";

// The message the agent receives when the owner runs a recipe.
export function buildRecipePrompt(recipe: Recipe): string {
  const apps = recipe.toolkits.map((toolkit) => toolkit.name).join(", ");
  const steps = recipe.steps
    .map((step, index) => `  ${index + 1}. ${step}`)
    .join("\n");
  return `TASK: ${recipe.title}\nLikely apps: ${apps}.\n\nSteps:\n${steps}\n\n${APPROVAL_LINE}`;
}

export type RecipeStats = { apps: number; steps: number };

export function recipeStats(recipe: Recipe): RecipeStats {
  return { apps: recipe.toolkits.length, steps: recipe.steps.length };
}

export function categoryLabel(id: string): string {
  return RECIPE_CATEGORIES.find((category) => category.id === id)?.label ?? id;
}

// Recipes in a category (all when none), that match the search text in their title or summary.
export function filterRecipes(options: {
  category?: string;
  query?: string;
}): Recipe[] {
  const query = (options.query ?? "").trim().toLowerCase();
  return RECIPES.filter((recipe) => {
    if (options.category && recipe.category !== options.category) {
      return false;
    }
    if (!query) {
      return true;
    }
    return `${recipe.title} ${recipe.summary}`.toLowerCase().includes(query);
  });
}

// Every app slug the catalogue uses, once each, for one logo lookup.
export function allToolkitSlugs(): string[] {
  return [
    ...new Set(
      RECIPES.flatMap((recipe) =>
        recipe.toolkits.map((toolkit) => toolkit.slug)
      )
    ),
  ];
}
