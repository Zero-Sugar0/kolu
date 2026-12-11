import "server-only";

import { Client } from "@upstash/qstash";

// Monthly, at 03:00 UTC on the first day of the month.
export const NUMBER_BILLING_CRON = "0 3 1 * *";

export async function ensureNumberBillingSchedule(
  origin: string
): Promise<{ created: boolean; scheduleId: string }> {
  const token = process.env.QSTASH_TOKEN;
  if (!token) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
  const client = new Client({ token });
  const destination = `${origin}/api/voice/numbers/billing`;
  const existing = await client.schedules.list();
  const found = existing.find((entry) => entry.destination === destination);
  if (found) {
    return { created: false, scheduleId: found.scheduleId };
  }
  const { scheduleId } = await client.schedules.create({
    cron: NUMBER_BILLING_CRON,
    destination,
  });
  return { created: true, scheduleId };
}
