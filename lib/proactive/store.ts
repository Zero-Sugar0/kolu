import "server-only";

import { eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";
import {
  CHECK_IN_OPTIONS,
  DEFAULT_PREFERENCES,
  DIGEST_OPTIONS,
  type ProactivePreferences,
} from "./preferences";

export async function getProactivePreferences(
  userId: string
): Promise<ProactivePreferences> {
  const [row] = await db
    .select({
      checkInFrequency: user.checkInFrequency,
      digestFrequency: user.digestFrequency,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!row) {
    return DEFAULT_PREFERENCES;
  }
  // A stored value that no longer appears in the options falls back to the default.
  const checkIn = CHECK_IN_OPTIONS.some((o) => o.value === row.checkInFrequency)
    ? (row.checkInFrequency as ProactivePreferences["checkInFrequency"])
    : DEFAULT_PREFERENCES.checkInFrequency;
  const digest = DIGEST_OPTIONS.some((o) => o.value === row.digestFrequency)
    ? (row.digestFrequency as ProactivePreferences["digestFrequency"])
    : DEFAULT_PREFERENCES.digestFrequency;
  return { checkInFrequency: checkIn, digestFrequency: digest };
}

export async function saveProactivePreferences(
  userId: string,
  prefs: ProactivePreferences
): Promise<void> {
  await db
    .update(user)
    .set({
      checkInFrequency: prefs.checkInFrequency,
      digestFrequency: prefs.digestFrequency,
      updatedAt: new Date(),
    })
    .where(eq(user.id, userId));
}
