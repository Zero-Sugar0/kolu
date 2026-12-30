import "server-only";

import { Client } from "@upstash/qstash";
import { dailyCheckOrigin } from "@/lib/agent-runs/schedule";
import {
  canRegisterQstashSchedules,
  configuredQstashWorkerOrigin,
  qstashPrimaryUrl,
} from "@/lib/qstash/origin";
import {
  deleteSchedulesForPath,
  reconcilePathSchedule,
} from "@/lib/qstash/schedules";

export const RECIPE_TICK_CRON = "0 * * * *";
export const RECIPE_DISPATCH_PATH = "/api/agent/recipes";
export const RECIPE_WORKER_TICK_PATH = "/api/agent/recipes-tick";

function qstash() {
  const token = process.env.QSTASH_TOKEN;
  if (!token) {
    return null;
  }
  return new Client({ token });
}

export function recipeTickTarget(): {
  origin: string;
  path: typeof RECIPE_DISPATCH_PATH | typeof RECIPE_WORKER_TICK_PATH;
} | null {
  const worker = configuredQstashWorkerOrigin();
  if (worker) {
    return { origin: worker, path: RECIPE_WORKER_TICK_PATH };
  }
  const primary = dailyCheckOrigin();
  return primary ? { origin: primary, path: RECIPE_DISPATCH_PATH } : null;
}

export async function ensureRecipeTickSchedule(
  origin: string,
  path:
    | typeof RECIPE_DISPATCH_PATH
    | typeof RECIPE_WORKER_TICK_PATH = RECIPE_DISPATCH_PATH
): Promise<{ created: boolean; scheduleId: string }> {
  const client = qstash();
  if (!client) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
  return await reconcilePathSchedule({
    client,
    cron: RECIPE_TICK_CRON,
    destination: `${origin}${path}`,
    requireCronMatch: true,
  });
}

export async function wakeRecipeDispatch() {
  const client = qstash();
  const url = qstashPrimaryUrl(RECIPE_DISPATCH_PATH);
  if (!(client && url)) {
    throw new Error("Recipe dispatch URL is not configured");
  }
  await client.publishJSON({ url });
}

// Creates the hourly schedule when the app can reach QStash. When the worker
// split is on, the cheap due-check runs on the worker and Vercel is woken only
// if a recipe is due. start(durableRecipeRun) stays on the primary origin.
export async function ensureRecipeTickFromEnv() {
  if (!canRegisterQstashSchedules()) {
    return;
  }
  const target = recipeTickTarget();
  const client = qstash();
  if (!(target && client)) {
    return;
  }
  try {
    await ensureRecipeTickSchedule(target.origin, target.path);
    if (target.path === RECIPE_WORKER_TICK_PATH) {
      await deleteSchedulesForPath(client, RECIPE_DISPATCH_PATH);
    } else {
      await deleteSchedulesForPath(client, RECIPE_WORKER_TICK_PATH);
    }
  } catch (error) {
    console.error(
      "[recipes] could not ensure the schedule",
      error instanceof Error ? error.message : error
    );
  }
}
