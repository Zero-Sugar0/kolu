import "server-only";

import { and, asc, eq, gt, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";

const PAGE_SIZE = 100;
// The SQL slot window is 90 minutes, wider than SLOT_GRACE_MS, so the query
// stays a superset of the JS due check, including daylight-saving edges.
// The route still applies dueKinds.

// Owners to look at, one page at a time, with each one's proactive settings and
// last run times. Guests are skipped. SQL drops owners who cannot be due this
// hour; the code checks still decide the exact slot.
// Kept apart from the daily-check runner so an idle QStash tick can query
// without loading skills, the AI SDK, or Composio.
export function ownersToReview(afterId?: string, now = new Date()) {
  const zone = sql`COALESCE(NULLIF(${user.timeZone}, ''), 'UTC')`;
  const localNow = sql`(${now}::timestamptz AT TIME ZONE ${zone})`;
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
        sql`cardinality(${user.checkInTimes}) > 0`,
        sql`NOT (
          ${user.proactiveFailures} >= 3
          AND ${user.proactiveFailedAt} IS NOT NULL
          AND ${user.proactiveFailedAt} > ${now}::timestamptz - interval '24 hours'
        )`,
        sql`(
          ${zone} NOT IN (SELECT name FROM pg_timezone_names)
          OR (
            EXTRACT(ISODOW FROM ${localNow})::int = ANY(${user.checkInDays})
            AND EXISTS (
              SELECT 1
              FROM unnest(${user.checkInTimes}) AS slot(tod)
              WHERE ${localNow} >= (date_trunc('day', ${localNow}) + slot.tod::time)
                AND ${localNow} < (
                  date_trunc('day', ${localNow})
                  + slot.tod::time
                  + interval '90 minutes'
                )
            )
          )
        )`,
        ...(afterId ? [gt(user.id, afterId)] : [])
      )
    )
    .orderBy(asc(user.id))
    .limit(PAGE_SIZE);
}
