import "server-only";

import { Client } from "@upstash/qstash";
import { qstashCallbackOrigin } from "@/lib/qstash/origin";
import { reconcilePathSchedule } from "@/lib/qstash/schedules";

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
  return await reconcilePathSchedule({
    client,
    cron: NUMBER_BILLING_CRON,
    destination: `${origin}/api/voice/numbers/billing`,
    requireCronMatch: false,
  });
}

// Creates the monthly billing schedule on startup. The destination is the worker
// origin when QSTASH_WORKER_BASE_URL is set, otherwise the production address.
// Local addresses are refused, so a laptop does not register the schedule.
export async function ensureNumberBillingFromEnv() {
  const origin = qstashCallbackOrigin();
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
