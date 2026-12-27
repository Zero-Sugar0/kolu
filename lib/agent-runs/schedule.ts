import "server-only";

import { Client } from "@upstash/qstash";
import { productionOrigin, qstashCallbackOrigin } from "@/lib/qstash/origin";
import { reconcilePathSchedule } from "@/lib/qstash/schedules";

// The check-in scheduler ticks hourly. A quarter-hour time the owner picks runs on the
// next hour tick, within the slot grace window. Each owner is due only at their own times.
export const DAILY_CHECK_CRON = "0 * * * *";

function qstash() {
  const token = process.env.QSTASH_TOKEN;
  if (!token) {
    return null;
  }
  return new Client({ token });
}

// The public https origin of this app, or null when it is not set. Localhost
// addresses are refused so the schedule does not point at them. Recipe ticks
// stay on this primary origin because they start Vercel Workflow runs.
export function dailyCheckOrigin() {
  return productionOrigin();
}

// Daily-check ticks are plain QStash HTTP work, so they follow the optional
// worker origin when QSTASH_WORKER_BASE_URL is set.
export function dailyCheckCallbackOrigin() {
  return qstashCallbackOrigin();
}

export async function ensureDailyCheckSchedule(
  origin: string
): Promise<{ created: boolean; scheduleId: string }> {
  const client = qstash();
  if (!client) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
  return await reconcilePathSchedule({
    client,
    cron: DAILY_CHECK_CRON,
    destination: `${origin}/api/agent/daily-check`,
    requireCronMatch: true,
  });
}

// Creates the hourly schedule when the app can reach QStash. Does nothing, and
// does not throw, when the token or the public address is missing.
export async function ensureDailyCheckFromEnv() {
  const origin = dailyCheckCallbackOrigin();
  const client = qstash();
  if (!(origin && client)) {
    return;
  }
  try {
    await ensureDailyCheckSchedule(origin);
  } catch (error) {
    console.error(
      "[daily-check] could not ensure the schedule",
      error instanceof Error ? error.message : error
    );
  }
}

// Asks QStash to run the check again now, so owners still due are not left
// until the next hourly tick.
export async function continueDailyCheck(origin: string) {
  const client = qstash();
  if (!client) {
    return;
  }
  await client.publishJSON({
    url: `${origin}/api/agent/daily-check`,
  });
}
