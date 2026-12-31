import "server-only";

import {
  createRecipeRun,
  listDueRecipes,
  listRecipesForTrigger,
  listStaleRunningRecipeRuns,
} from "@/lib/recipes/engine-store";
import { canClaimRecipeRun } from "@/lib/recipes/lease";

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
      if (created || canClaimRecipeRun(run, now)) {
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

// Restarts recipe runs whose worker died. The lease keeps a live run from being
// started twice; an expired lease is claimed again by executeRecipeRun.
export async function recoverStaleRecipeRuns(now = new Date()) {
  const stale = await listStaleRunningRecipeRuns(now);
  const results = await Promise.allSettled(
    stale.map((row) => startRecipeRun(row.id))
  );
  return {
    recovered: results.filter((result) => result.status === "fulfilled").length,
    stale: stale.length,
  };
}
