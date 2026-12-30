import "server-only";

import { Client } from "@upstash/qstash";
import { qstashCallbackOrigin } from "@/lib/qstash/origin";
import { reconcilePathSchedule } from "@/lib/qstash/schedules";

export const ACCOUNT_PURGE_CRON = "30 3 * * *";

export async function ensureAccountPurgeFromEnv() {
  const origin = qstashCallbackOrigin();
  const token = process.env.QSTASH_TOKEN;
  if (!(origin && token)) {
    return;
  }
  try {
    const client = new Client({ token });
    await reconcilePathSchedule({
      client,
      cron: ACCOUNT_PURGE_CRON,
      destination: `${origin}/api/agent/account-purge`,
      requireCronMatch: true,
    });
  } catch (error) {
    console.error(
      "[account] could not ensure the purge schedule",
      error instanceof Error ? error.message : error
    );
  }
}
