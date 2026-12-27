import "server-only";

import { Client } from "@upstash/qstash";
import { configuredQstashWorkerOrigin } from "@/lib/qstash/origin";
import { reconcilePathSchedule } from "@/lib/qstash/schedules";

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
  return await reconcilePathSchedule({
    client,
    cron: AUTOPILOT_CRON,
    destination: `${origin}/api/agent/autopilot`,
    requireCronMatch: false,
  });
}

// Creates the schedule at startup, from the same environment the daily check uses, so nothing is run by
// hand after a deploy. A failure is logged and never stops the app from starting.
export async function ensureAutopilotFromEnv(): Promise<void> {
  const worker = configuredQstashWorkerOrigin();
  const origin =
    worker ?? (process.env.PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");
  if (
    !((worker || origin.startsWith("https://")) && process.env.QSTASH_TOKEN)
  ) {
    return;
  }
  try {
    await ensureAutopilotSchedule(origin);
  } catch (error) {
    console.error(
      "[autopilot] could not ensure the schedule",
      error instanceof Error ? error.message : error
    );
  }
}
