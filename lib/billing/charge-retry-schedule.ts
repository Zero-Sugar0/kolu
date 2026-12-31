import "server-only";

import { Client } from "@upstash/qstash";
import { qstashCallbackOrigin } from "@/lib/qstash/origin";
import { reconcilePathSchedule } from "@/lib/qstash/schedules";

// Hourly at minute 0, with the other hourly ticks, so Neon wakes once.
// One schedule per path, with a stable id derived from the path.
export const CHARGE_RETRY_CRON = "0 * * * *";

export async function ensureChargeRetrySchedule(
  origin: string
): Promise<{ created: boolean; scheduleId: string }> {
  const token = process.env.QSTASH_TOKEN;
  if (!token) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
  const client = new Client({ token });
  return await reconcilePathSchedule({
    client,
    cron: CHARGE_RETRY_CRON,
    destination: `${origin}/api/billing/charges/retry`,
    requireCronMatch: true,
  });
}

export async function ensureChargeRetryFromEnv() {
  const origin = qstashCallbackOrigin();
  if (!(origin && process.env.QSTASH_TOKEN)) {
    return;
  }
  try {
    await ensureChargeRetrySchedule(origin);
  } catch (error) {
    console.error(
      "[billing] could not ensure the charge retry schedule",
      error instanceof Error ? error.message : error
    );
  }
}
