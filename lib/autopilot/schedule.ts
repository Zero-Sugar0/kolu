import "server-only";

import { Client } from "@upstash/qstash";

// Hourly, at the top of the hour. Each autopilot still runs at most once in twenty hours.
export const AUTOPILOT_CRON = "0 * * * *";

export async function ensureAutopilotSchedule(
  origin: string
): Promise<{ created: boolean; scheduleId: string }> {
  const token = process.env.QSTASH_TOKEN;
  if (!token) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
  const client = new Client({ token });
  const destination = `${origin}/api/agent/autopilot`;
  const existing = await client.schedules.list();
  const found = existing.find((entry) => entry.destination === destination);
  if (found) {
    return { created: false, scheduleId: found.scheduleId };
  }
  const { scheduleId } = await client.schedules.create({
    cron: AUTOPILOT_CRON,
    destination,
  });
  return { created: true, scheduleId };
}
