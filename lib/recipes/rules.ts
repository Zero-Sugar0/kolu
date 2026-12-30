// Pure helpers for recipes: the prompt the agent receives, the stats shown on a card, and filtering.
// Tested, so every recipe reads the same way.

import { RECIPE_CATEGORIES, RECIPES, type Recipe } from "@/lib/recipes/catalog";

export const APPROVAL_LINE =
  "Follow the shared autonomy tiers: act freely on reads and drafts, act and report on routine record updates, and follow the owner's approval mode for payments, deletions, calls, meeting joins, and outbound sends. If a tool queues an action for approval, do not retry it.";

// The message the agent receives when the owner runs a recipe.
export function buildRecipePrompt(recipe: Recipe): string {
  const apps = recipe.toolkits.map((toolkit) => toolkit.name).join(", ");
  const steps = recipe.steps
    .map((step, index) => `  ${index + 1}. ${step}`)
    .join("\n");
  const business = [
    recipe.trigger ? `Trigger: ${recipe.trigger}` : null,
    recipe.kpi ? `KPI: ${recipe.kpi}` : null,
    recipe.approval ? `Approval: ${recipe.approval}` : null,
    recipe.escalation ? `Escalation: ${recipe.escalation}` : null,
  ].filter((line): line is string => Boolean(line));
  const extra = business.length > 0 ? `\n\n${business.join("\n")}` : "";
  return `TASK: ${recipe.title}\nLikely apps: ${apps}.\n\nSteps:\n${steps}${extra}\n\n${APPROVAL_LINE}`;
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

export const RECIPE_PAGE_SIZE = 12;

export type RecipePage<T> = {
  from: number;
  items: T[];
  page: number;
  pageCount: number;
  to: number;
  total: number;
};

// One page of items, with the page clamped to the range that exists. Pure, so it is tested.
export function paginate<T>(
  items: T[],
  requestedPage: number,
  size = RECIPE_PAGE_SIZE
): RecipePage<T> {
  const pageCount = Math.max(1, Math.ceil(items.length / size));
  const page = Math.min(Math.max(1, Math.floor(requestedPage) || 1), pageCount);
  const start = (page - 1) * size;
  const pageItems = items.slice(start, start + size);
  return {
    from: items.length === 0 ? 0 : start + 1,
    items: pageItems,
    page,
    pageCount,
    to: start + pageItems.length,
    total: items.length,
  };
}

// The page numbers to show. A gap is named by the page number that follows it, so each gap has a key
// that is unique and stable: 1 … 4 5 6 … 12 is [1, "gap-before-4", 4, 5, 6, "gap-before-12", 12].
export function pageNumbers(
  page: number,
  pageCount: number
): (number | string)[] {
  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }
  const shown = new Set(
    [1, pageCount, page - 1, page, page + 1].filter(
      (n) => n >= 1 && n <= pageCount
    )
  );
  const sorted = [...shown].sort((a, b) => a - b);
  const result: (number | string)[] = [];
  for (const [index, number] of sorted.entries()) {
    if (index > 0 && number - sorted[index - 1] > 1) {
      result.push(`gap-before-${number}`);
    }
    result.push(number);
  }
  return result;
}
