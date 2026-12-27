import "server-only";

import { Client } from "@upstash/qstash";
import { qstashCallbackOrigin } from "@/lib/qstash/origin";
import { reconcilePathSchedule } from "@/lib/qstash/schedules";

// The watchdog runs hourly, so a stalled mission is noticed within the hour.
export const WATCHDOG_CRON = "0 * * * *";

export async function ensureWatchdogSchedule(
  origin: string
): Promise<{ created: boolean; scheduleId: string }> {
  const token = process.env.QSTASH_TOKEN;
  if (!token) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
  const client = new Client({ token });
  return await reconcilePathSchedule({
    client,
    cron: WATCHDOG_CRON,
    destination: `${origin}/api/missions/watchdog`,
    requireCronMatch: true,
  });
}

export async function ensureWatchdogFromEnv() {
  const origin = qstashCallbackOrigin();
  if (!(origin && process.env.QSTASH_TOKEN)) {
    return;
  }
  try {
    await ensureWatchdogSchedule(origin);
  } catch (error) {
    console.error(
      "[watchdog] could not ensure the schedule",
      error instanceof Error ? error.message : error
    );
  }
}
