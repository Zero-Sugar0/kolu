import "server-only";

import { Client } from "@upstash/qstash";
import { dailyCheckOrigin } from "@/lib/agent-runs/schedule";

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

// Creates the monthly billing schedule on startup, from the deployment's own settings
// (PUBLIC_API_BASE_URL or the production address, and QSTASH_TOKEN). Preview and local
// addresses are refused by dailyCheckOrigin, so only the production deployment schedules it.
export async function ensureNumberBillingFromEnv() {
  const origin = dailyCheckOrigin();
  if (!(origin && process.env.QSTASH_TOKEN)) {
    return;
  }
  try {
    await ensureNumberBillingSchedule(origin);
  } catch (error) {
    console.error(
      "[number-billing] could not ensure the schedule",
      error instanceof Error ? error.message : error
    );
  }
}
