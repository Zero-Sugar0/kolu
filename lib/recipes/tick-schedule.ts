import "server-only";

import { Client } from "@upstash/qstash";
import { dailyCheckOrigin } from "@/lib/agent-runs/schedule";
import { reconcilePathSchedule } from "@/lib/qstash/schedules";

export const RECIPE_TICK_CRON = "0 * * * *";

function qstash() {
  const token = process.env.QSTASH_TOKEN;
  if (!token) {
    return null;
  }
  return new Client({ token });
}

export async function ensureRecipeTickSchedule(
  origin: string
): Promise<{ created: boolean; scheduleId: string }> {
  const client = qstash();
  if (!client) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
  return await reconcilePathSchedule({
    client,
    cron: RECIPE_TICK_CRON,
    destination: `${origin}/api/agent/recipes`,
    requireCronMatch: true,
  });
}

export async function ensureRecipeTickFromEnv() {
  const origin = dailyCheckOrigin();
  const client = qstash();
  if (!(origin && client)) {
    return;
  }
  try {
    await ensureRecipeTickSchedule(origin);
  } catch (error) {
    console.error(
      "[recipes] could not ensure the schedule",
      error instanceof Error ? error.message : error
    );
  }
}
