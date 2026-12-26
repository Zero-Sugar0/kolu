import "server-only";

import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { backgroundFailure } from "@/lib/db/schema";

export async function recordBackgroundFailure(input: {
  attempts: number;
  error: string;
  source: string;
  sourceId: string;
  userId: string;
}) {
  await db
    .insert(backgroundFailure)
    .values({
      attempts: input.attempts,
      error: input.error.slice(0, 2000),
      source: input.source,
      sourceId: input.sourceId,
      status: "open",
      userId: input.userId,
    })
    .onConflictDoUpdate({
      set: {
        attempts: input.attempts,
        error: input.error.slice(0, 2000),
        status: "open",
        updatedAt: new Date(),
      },
      target: [backgroundFailure.source, backgroundFailure.sourceId],
    });
}

export function listOpenFailures(userId: string) {
  return db
    .select()
    .from(backgroundFailure)
    .where(
      and(
        eq(backgroundFailure.userId, userId),
        eq(backgroundFailure.status, "open")
      )
    )
    .orderBy(desc(backgroundFailure.updatedAt))
    .limit(50);
}
