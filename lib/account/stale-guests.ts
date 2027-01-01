// biome-ignore-all lint/performance/noAwaitInLoops: deletes must stay sequential so foreign keys can clear in order.
import "server-only";

import { sql } from "drizzle-orm";
import {
  guestEmailSqlPattern,
  STALE_GUEST_CLEANUP_BATCH,
  STALE_GUEST_CLEANUP_MAX_BATCHES,
  STALE_GUEST_IDLE_DAYS,
} from "@/lib/constants";
import { db } from "@/lib/db/queries";
import {
  rateLimitRedisConfigured,
  readCleanupDayStamp,
  writeCleanupDayStamp,
} from "@/lib/ratelimit";

type UserForeignKey = { column: string; table: string };

export function utcDayStamp(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

// Cheap gate: skip unless this UTC day has not already finished a cleanup.
// Redis holds the stamp when it is available. Without Redis, only the 00:00
// hourly tick does the work, so later hours of the same day exit immediately.
export async function shouldRunStaleGuestCleanup(
  now = new Date()
): Promise<boolean> {
  const today = utcDayStamp(now);
  const stamp = await readCleanupDayStamp();
  if (stamp === today) {
    return false;
  }
  if (stamp !== null) {
    return true;
  }
  // Redis can remember that today's pass already ran. Without Redis, only the
  // midnight hourly tick does the work so later hours stay cheap.
  if (rateLimitRedisConfigured()) {
    return true;
  }
  return now.getUTCHours() === 0;
}

async function userForeignKeys(): Promise<UserForeignKey[]> {
  const rows = (await db.execute(sql`
    SELECT
      tc.table_name AS table,
      kcu.column_name AS column
    FROM information_schema.table_constraints AS tc
    INNER JOIN information_schema.key_column_usage AS kcu
      ON tc.constraint_name = kcu.constraint_name
      AND tc.table_schema = kcu.table_schema
    INNER JOIN information_schema.constraint_column_usage AS ccu
      ON ccu.constraint_name = tc.constraint_name
      AND ccu.table_schema = tc.table_schema
    WHERE tc.constraint_type = 'FOREIGN KEY'
      AND tc.table_schema = 'public'
      AND ccu.table_name = 'User'
    ORDER BY tc.table_name, kcu.column_name
  `)) as unknown as UserForeignKey[];
  return rows;
}

async function staleGuestIds(limit: number): Promise<string[]> {
  const rows = (await db.execute(sql`
    SELECT u.id
    FROM "User" u
    WHERE u.email ~ ${guestEmailSqlPattern}
      AND u."subscriptionPlan" IS NULL
      AND u."polarSubscriptionId" IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM "BillingCharge" b WHERE b."userId" = u.id
      )
      AND NOT EXISTS (
        SELECT 1 FROM "CreditTopUp" t WHERE t."userId" = u.id
      )
      AND NOT EXISTS (
        SELECT 1 FROM "ChatCreditPeriod" p WHERE p."userId" = u.id
      )
      AND GREATEST(
        u."updatedAt",
        u."createdAt",
        COALESCE(
          (SELECT MAX(c."createdAt") FROM "Chat" c WHERE c."userId" = u.id),
          u."createdAt"
        ),
        COALESCE(
          (
            SELECT MAX(m."createdAt")
            FROM "Message_v2" m
            INNER JOIN "Chat" c ON c.id = m."chatId"
            WHERE c."userId" = u.id
          ),
          u."createdAt"
        ),
        COALESCE(
          (SELECT MAX(d."createdAt") FROM "Document" d WHERE d."userId" = u.id),
          u."createdAt"
        )
      ) < (now() - (${STALE_GUEST_IDLE_DAYS} * interval '1 day'))
    ORDER BY u."createdAt" ASC
    LIMIT ${limit}
  `)) as unknown as { id: string }[];
  return rows.map((row) => row.id);
}

async function isDeletableGuest(userId: string): Promise<boolean> {
  const rows = (await db.execute(sql`
    SELECT id
    FROM "User"
    WHERE id = ${userId}
      AND email ~ ${guestEmailSqlPattern}
      AND "subscriptionPlan" IS NULL
      AND "polarSubscriptionId" IS NULL
    LIMIT 1
  `)) as unknown as { id: string }[];
  return rows.length === 1;
}

async function clearChatDependents(userId: string) {
  await db.execute(sql`
    DELETE FROM "Vote_v2"
    WHERE "chatId" IN (SELECT id FROM "Chat" WHERE "userId" = ${userId})
  `);
  await db.execute(sql`
    DELETE FROM "Message_v2"
    WHERE "chatId" IN (SELECT id FROM "Chat" WHERE "userId" = ${userId})
  `);
  await db.execute(sql`
    DELETE FROM "Stream"
    WHERE "chatId" IN (SELECT id FROM "Chat" WHERE "userId" = ${userId})
  `);
}

async function clearUserForeignKeys(userId: string, keys: UserForeignKey[]) {
  let remaining = [...keys];
  for (
    let pass = 0;
    pass < keys.length + 2 && remaining.length > 0;
    pass += 1
  ) {
    const failed: UserForeignKey[] = [];
    for (const key of remaining) {
      try {
        await db.execute(
          sql`DELETE FROM ${sql.identifier(key.table)} WHERE ${sql.identifier(key.column)} = ${userId}`
        );
      } catch (error) {
        failed.push(key);
        console.error("[guest-cleanup] could not clear table", {
          column: key.column,
          message: error instanceof Error ? error.message : String(error),
          table: key.table,
          userId,
        });
      }
    }
    if (failed.length === remaining.length) {
      break;
    }
    remaining = failed;
  }
  return remaining;
}

export async function deleteStaleGuest(userId: string): Promise<boolean> {
  if (!(await isDeletableGuest(userId))) {
    return false;
  }
  await clearChatDependents(userId);
  const leftover = await clearUserForeignKeys(userId, await userForeignKeys());
  if (leftover.length > 0) {
    console.error("[guest-cleanup] left the guest row in place", {
      leftover,
      userId,
    });
    return false;
  }
  const deleted = (await db.execute(sql`
    DELETE FROM "User"
    WHERE id = ${userId}
      AND email ~ ${guestEmailSqlPattern}
      AND "subscriptionPlan" IS NULL
      AND "polarSubscriptionId" IS NULL
    RETURNING id
  `)) as unknown as { id: string }[];
  return deleted.length === 1;
}

export async function cleanupStaleGuests(now = new Date()): Promise<{
  deleted: number;
  ran: boolean;
  skipped: boolean;
}> {
  if (!(await shouldRunStaleGuestCleanup(now))) {
    return { deleted: 0, ran: false, skipped: true };
  }

  let deleted = 0;
  for (let batch = 0; batch < STALE_GUEST_CLEANUP_MAX_BATCHES; batch += 1) {
    const ids = await staleGuestIds(STALE_GUEST_CLEANUP_BATCH);
    if (ids.length === 0) {
      break;
    }
    for (const id of ids) {
      if (await deleteStaleGuest(id)) {
        deleted += 1;
      }
    }
  }

  await writeCleanupDayStamp(utcDayStamp(now));
  return { deleted, ran: true, skipped: false };
}
