import "server-only";

import { and, asc, eq, gt } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";

const PAGE_SIZE = 100;

// Owners to look at, one page at a time, with each one's proactive settings and
// last run times. Guests are skipped. The code checks decide what is due.
// Kept apart from the daily-check runner so an idle QStash tick can query
// without loading skills, the AI SDK, or Composio.
export function ownersToReview(afterId?: string) {
  return db
    .select({
      checkInDays: user.checkInDays,
      checkInTimes: user.checkInTimes,
      id: user.id,
      lastCheckInAt: user.lastCheckInAt,
      proactiveFailedAt: user.proactiveFailedAt,
      proactiveFailures: user.proactiveFailures,
      timeZone: user.timeZone,
    })
    .from(user)
    .where(
      and(
        eq(user.isAnonymous, false),
        ...(afterId ? [gt(user.id, afterId)] : [])
      )
    )
    .orderBy(asc(user.id))
    .limit(PAGE_SIZE);
}
