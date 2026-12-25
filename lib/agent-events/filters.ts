import "server-only";

import { and, eq } from "drizzle-orm";
import { eventMatchesFilter } from "@/lib/agent-events/filter-rules";
import { db } from "@/lib/db/queries";
import { eventTriggerFilter } from "@/lib/db/schema";

export async function eventPassesFilters(input: {
  data: Record<string, unknown>;
  triggerSlug: string;
  userId: string;
}): Promise<boolean> {
  const [row] = await db
    .select()
    .from(eventTriggerFilter)
    .where(
      and(
        eq(eventTriggerFilter.userId, input.userId),
        eq(eventTriggerFilter.triggerSlug, input.triggerSlug)
      )
    )
    .limit(1);
  if (!row?.enabled) {
    return true;
  }
  return eventMatchesFilter(input.data, row.rules);
}

export async function saveEventFilter(input: {
  enabled: boolean;
  rules: { exclude?: Record<string, string>; include?: Record<string, string> };
  triggerSlug: string;
  userId: string;
}) {
  const [row] = await db
    .insert(eventTriggerFilter)
    .values({
      enabled: input.enabled,
      rules: input.rules,
      triggerSlug: input.triggerSlug,
      userId: input.userId,
    })
    .onConflictDoUpdate({
      set: {
        enabled: input.enabled,
        rules: input.rules,
        updatedAt: new Date(),
      },
      target: [eventTriggerFilter.userId, eventTriggerFilter.triggerSlug],
    })
    .returning();
  return row;
}

export function listEventFilters(userId: string) {
  return db
    .select()
    .from(eventTriggerFilter)
    .where(eq(eventTriggerFilter.userId, userId));
}
