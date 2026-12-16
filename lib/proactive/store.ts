import "server-only";

import { eq } from "drizzle-orm";
import {
  normaliseCheckInDays,
  normaliseCheckInTimes,
} from "@/lib/agent-runs/check-in-slots";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";
import {
  DEFAULT_PREFERENCES,
  type ProactivePreferences,
} from "@/lib/proactive/preferences";

export async function getProactivePreferences(
  userId: string
): Promise<ProactivePreferences> {
  const [row] = await db
    .select({ checkInDays: user.checkInDays, checkInTimes: user.checkInTimes })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!row) {
    return DEFAULT_PREFERENCES;
  }
  return {
    checkInDays:
      normaliseCheckInDays(row.checkInDays) ?? DEFAULT_PREFERENCES.checkInDays,
    checkInTimes: normaliseCheckInTimes(row.checkInTimes) ?? [],
  };
}

// Saves the schedule. Anything invalid is refused rather than stored.
export async function saveProactivePreferences(
  userId: string,
  prefs: ProactivePreferences
): Promise<void> {
  const times = normaliseCheckInTimes(prefs.checkInTimes);
  const days = normaliseCheckInDays(prefs.checkInDays);
  if (!times || !days) {
    throw new Error("The check-in schedule is not valid.");
  }
  await db
    .update(user)
    .set({ checkInDays: days, checkInTimes: times, updatedAt: new Date() })
    .where(eq(user.id, userId));
}
