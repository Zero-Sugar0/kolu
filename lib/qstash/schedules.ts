import type { Client, Schedule } from "@upstash/qstash";
import { qstashId } from "@/lib/qstash/ids";
import { destinationPath } from "@/lib/qstash/origin";

export function schedulesForPath(
  schedules: Schedule[],
  path: string
): Schedule[] {
  const normalized = path.replace(/\/$/, "") || "/";
  return schedules.filter(
    (entry) => destinationPath(entry.destination) === normalized
  );
}

// Stable QStash schedule id for one callback path. Concurrent deploys then
// update the same schedule instead of creating a second copy of the tick.
export function scheduleIdForPath(path: string): string {
  const normalized = path.replace(/\/$/, "") || "/";
  return qstashId(`yed${normalized.replaceAll("/", "-")}`);
}

// Finds the schedule for this path, not only the exact destination URL. A
// previous Vercel destination is replaced so Vercel and Railway never keep two
// copies of the same tick, and both deployments resolve the same URL.
export async function deleteSchedulesForPath(
  client: Client,
  path: string
): Promise<number> {
  const existing = await client.schedules.list();
  const matches = schedulesForPath(existing, path);
  await Promise.all(
    matches.map((entry) => client.schedules.delete(entry.scheduleId))
  );
  return matches.length;
}

export async function reconcilePathSchedule({
  client,
  cron,
  destination,
  requireCronMatch,
}: {
  client: Client;
  cron: string;
  destination: string;
  requireCronMatch: boolean;
}): Promise<{ created: boolean; scheduleId: string }> {
  const path = destinationPath(destination);
  if (!path) {
    throw new Error("QStash destination is not a valid URL");
  }
  const wantedId = scheduleIdForPath(path);
  const existing = await client.schedules.list();
  const matches = schedulesForPath(existing, path);
  const found = matches.find((entry) => {
    if (entry.scheduleId !== wantedId) {
      return false;
    }
    if (entry.destination !== destination) {
      return false;
    }
    return requireCronMatch ? entry.cron === cron : true;
  });
  if (found) {
    await Promise.all(
      matches
        .filter((entry) => entry.scheduleId !== found.scheduleId)
        .map((entry) => client.schedules.delete(entry.scheduleId))
    );
    return { created: false, scheduleId: found.scheduleId };
  }
  await Promise.all(
    matches.map((entry) => client.schedules.delete(entry.scheduleId))
  );
  const { scheduleId } = await client.schedules.create({
    cron,
    destination,
    scheduleId: wantedId,
  });
  return { created: true, scheduleId };
}
