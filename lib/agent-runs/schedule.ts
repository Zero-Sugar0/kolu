import "server-only";

import { Client } from "@upstash/qstash";

// The daily check is started every hour; each owner is checked at 08:00 in their own time zone.
export const DAILY_CHECK_CRON = "0 * * * *";

export async function ensureDailyCheckSchedule(
  origin: string
): Promise<{ created: boolean; scheduleId: string }> {
  const token = process.env.QSTASH_TOKEN;
  if (!token) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
  const client = new Client({ token });
  const destination = `${origin}/api/agent/daily-check`;
  const existing = await client.schedules.list();
  const found = existing.find((entry) => entry.destination === destination);
  if (found) {
    return { created: false, scheduleId: found.scheduleId };
  }
  const { scheduleId } = await client.schedules.create({
    cron: DAILY_CHECK_CRON,
    destination,
  });
  return { created: true, scheduleId };
}
