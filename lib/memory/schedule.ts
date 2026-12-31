import "server-only";

import { Client } from "@upstash/qstash";
import { qstashCallbackOrigin } from "@/lib/qstash/origin";
import { reconcilePathSchedule } from "@/lib/qstash/schedules";

// Same minute as the other hourly ticks so Neon wakes once per hour.
export const MEMORY_MAINTAIN_CRON = "0 * * * *";

export async function ensureMemoryMaintainSchedule(
  origin: string
): Promise<{ created: boolean; scheduleId: string }> {
  const token = process.env.QSTASH_TOKEN;
  if (!token) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
  const client = new Client({ token });
  return await reconcilePathSchedule({
    client,
    cron: MEMORY_MAINTAIN_CRON,
    destination: `${origin}/api/agent/memory-maintain`,
    requireCronMatch: true,
  });
}

export async function ensureMemoryMaintainFromEnv() {
  const origin = qstashCallbackOrigin();
  const token = process.env.QSTASH_TOKEN;
  if (!(origin && token)) {
    return;
  }
  try {
    await ensureMemoryMaintainSchedule(origin);
  } catch (error) {
    console.error(
      "[memory] could not ensure the maintain schedule",
      error instanceof Error ? error.message : error
    );
  }
}
