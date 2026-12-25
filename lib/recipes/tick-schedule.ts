import "server-only";

import { Client } from "@upstash/qstash";
import { dailyCheckOrigin } from "@/lib/agent-runs/schedule";

export const RECIPE_TICK_CRON = "*/15 * * * *";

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
  const destination = `${origin}/api/agent/recipes`;
  const existing = await client.schedules.list();
  const found = existing.find((entry) => entry.destination === destination);
  if (found && found.cron === RECIPE_TICK_CRON) {
    return { created: false, scheduleId: found.scheduleId };
  }
  if (found) {
    await client.schedules.delete(found.scheduleId);
  }
  const { scheduleId } = await client.schedules.create({
    cron: RECIPE_TICK_CRON,
    destination,
  });
  return { created: true, scheduleId };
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
