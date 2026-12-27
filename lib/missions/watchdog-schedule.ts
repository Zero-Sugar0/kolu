import "server-only";

import { Client } from "@upstash/qstash";
import { dailyCheckOrigin } from "@/lib/agent-runs/schedule";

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
  const destination = `${origin}/api/missions/watchdog`;
  const existing = await client.schedules.list();
  const found = existing.find((entry) => entry.destination === destination);
  if (found && found.cron === WATCHDOG_CRON) {
    return { created: false, scheduleId: found.scheduleId };
  }
  // A schedule made with the old 15-minute cron is replaced, so ticks stay hourly.
  if (found) {
    await client.schedules.delete(found.scheduleId);
  }
  const { scheduleId } = await client.schedules.create({
    cron: WATCHDOG_CRON,
    destination,
  });
  return { created: true, scheduleId };
}

export async function ensureWatchdogFromEnv() {
  const origin = dailyCheckOrigin();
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
