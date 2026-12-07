import "server-only";

import { Client } from "@upstash/qstash";

// The daily check is started every hour. An owner stays due from 08:00 in their
// own time zone until that day's check has run.
export const DAILY_CHECK_CRON = "0 * * * *";

function qstash() {
  const token = process.env.QSTASH_TOKEN;
  if (!token) {
    return null;
  }
  return new Client({ token });
}

// The public https origin of this app, or null when it is not set. Preview and
// localhost addresses are refused so the schedule does not point at them.
export function dailyCheckOrigin() {
  const configured =
    process.env.PUBLIC_API_BASE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined);
  if (!configured) {
    return null;
  }
  try {
    const url = new URL(configured);
    if (
      url.protocol !== "https:" ||
      /^(localhost|127\.0\.0\.1)$/i.test(url.hostname)
    ) {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

export async function ensureDailyCheckSchedule(
  origin: string
): Promise<{ created: boolean; scheduleId: string }> {
  const client = qstash();
  if (!client) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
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

// Creates the hourly schedule when the app can reach QStash. Does nothing, and
// does not throw, when the token or the public address is missing.
export async function ensureDailyCheckFromEnv() {
  const origin = dailyCheckOrigin();
  const client = qstash();
  if (!(origin && client)) {
    return;
  }
  try {
    await ensureDailyCheckSchedule(origin);
  } catch (error) {
    console.error(
      "[daily-check] could not ensure the schedule",
      error instanceof Error ? error.message : error
    );
  }
}

// Asks QStash to run the check again now, so owners still due are not left
// until the next hour.
export async function continueDailyCheck(origin: string) {
  const client = qstash();
  if (!client) {
    return;
  }
  await client.publishJSON({
    url: `${origin}/api/agent/daily-check`,
  });
}
