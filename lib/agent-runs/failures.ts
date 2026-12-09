import "server-only";

import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";

// Counts failed passes for an owner, and clears the count after a clean run.
export async function recordOwnerFailure(
  userId: string,
  now = new Date()
): Promise<void> {
  await db
    .update(user)
    .set({
      proactiveFailedAt: now,
      proactiveFailures: sql`${user.proactiveFailures} + 1`,
    })
    .where(eq(user.id, userId));
}

export async function clearOwnerFailures(userId: string): Promise<void> {
  await db
    .update(user)
    .set({ proactiveFailedAt: null, proactiveFailures: 0 })
    .where(eq(user.id, userId));
}
