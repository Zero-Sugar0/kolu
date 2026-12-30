import "server-only";

import { Client } from "@upstash/qstash";
import { qstashCallbackOrigin } from "@/lib/qstash/origin";
import { reconcilePathSchedule } from "@/lib/qstash/schedules";

export const MEMORY_MAINTAIN_CRON = "15 * * * *";

export async function ensureMemoryMaintainFromEnv() {
  const origin = qstashCallbackOrigin();
  const token = process.env.QSTASH_TOKEN;
  if (!(origin && token)) {
    return;
  }
  try {
    const client = new Client({ token });
    await reconcilePathSchedule({
      client,
      cron: MEMORY_MAINTAIN_CRON,
      destination: `${origin}/api/agent/memory-maintain`,
      requireCronMatch: true,
    });
  } catch (error) {
    console.error(
      "[memory] could not ensure the maintain schedule",
      error instanceof Error ? error.message : error
    );
  }
}
