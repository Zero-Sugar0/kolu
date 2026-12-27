import "server-only";

import {
  createRecipeRun,
  listDueRecipes,
  listRecipesForTrigger,
} from "@/lib/recipes/engine-store";

export async function startRecipeRun(runId: string) {
  const [{ start }, { durableRecipeRun }] = await Promise.all([
    import("workflow/api"),
    import("@/lib/workflows/recipe-turn"),
  ]);
  return start(durableRecipeRun, [{ runId }], {
    experimental_hook: { token: `recipe-run:${runId}` },
  });
}

export async function dispatchDueRecipes(now = new Date()) {
  const due = await listDueRecipes(now);
  if (due.length === 0) {
    return { due: 0, started: 0 };
  }
  const results = await Promise.allSettled(
    due.map(async (recipe) => {
      const slot = recipe.nextRunAt?.toISOString() ?? now.toISOString();
      const { created, run } = await createRecipeRun({
        idempotencyKey: `schedule:${recipe.id}:${slot}`,
        installedRecipeId: recipe.id,
        userId: recipe.userId,
      });
      if (created || run.status === "queued" || run.status === "failed") {
        await startRecipeRun(run.id);
        return run.id;
      }
      return null;
    })
  );
  const started = results.filter(
    (result) => result.status === "fulfilled" && result.value
  ).length;
  return { due: due.length, started };
}

export async function dispatchTriggerRecipes(input: {
  eventId: string;
  triggerSlug: string;
  userId: string;
}) {
  const recipes = await listRecipesForTrigger(input.userId, input.triggerSlug);
  const started = await Promise.all(
    recipes.map(async (recipe) => {
      const { run } = await createRecipeRun({
        idempotencyKey: `trigger:${recipe.id}:${input.eventId}`,
        installedRecipeId: recipe.id,
        triggerEventId: input.eventId,
        userId: input.userId,
      });
      await startRecipeRun(run.id);
      return run.id;
    })
  );
  return started;
}
