import "server-only";

import { Client } from "@upstash/qstash";

// The gateway is a fallback for when Photon cannot call the webhook. QStash runs
// it on this schedule, the same way Kolu runs its other scheduled work.
export const PHOTON_GATEWAY_CRON = "*/5 * * * *";

export async function ensurePhotonGatewaySchedule(
  origin: string
): Promise<{ created: boolean; scheduleId: string }> {
  const token = process.env.QSTASH_TOKEN;
  if (!token) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
  const client = new Client({ token });
  const destination = `${origin}/api/photon/gateway`;

  // One schedule per destination. Running this again does not add another.
  const existing = await client.schedules.list();
  const found = existing.find((entry) => entry.destination === destination);
  if (found) {
    return { created: false, scheduleId: found.scheduleId };
  }
  const { scheduleId } = await client.schedules.create({
    cron: PHOTON_GATEWAY_CRON,
    destination,
  });
  return { created: true, scheduleId };
}
