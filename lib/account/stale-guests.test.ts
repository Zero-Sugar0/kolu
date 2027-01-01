import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { closeRateLimitClients } from "@/lib/ratelimit";
import {
  cleanupStaleGuests,
  deleteStaleGuest,
  shouldRunStaleGuestCleanup,
  utcDayStamp,
} from "./stale-guests";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("stale guest cleanup gate", () => {
  it("stamps the UTC day", () => {
    assert.equal(
      utcDayStamp(new Date("2026-12-31T15:04:00.000Z")),
      "2026-12-31"
    );
  });

  it("runs at 00:00 UTC when Redis has no stamp", async () => {
    if (process.env.REDIS_URL) {
      const { createClient } = await import("redis");
      const redis = createClient({ url: process.env.REDIS_URL });
      await redis.connect();
      await redis.del("yed:guest-cleanup:day");
      await redis.quit();
      assert.equal(
        await shouldRunStaleGuestCleanup(new Date("2026-12-31T01:10:00.000Z")),
        true
      );
      return;
    }
    assert.equal(
      await shouldRunStaleGuestCleanup(new Date("2026-12-31T00:10:00.000Z")),
      true
    );
    assert.equal(
      await shouldRunStaleGuestCleanup(new Date("2026-12-31T01:10:00.000Z")),
      false
    );
  });

  after(async () => {
    await closeRateLimitClients();
  });
});

describe("stale guest cleanup", { skip: !hasDatabase }, () => {
  const stamp = Date.now();
  let staleGuestId = "";
  let freshGuestId = "";
  let staleMemberId = "";
  let plannedGuestId = "";

  before(async () => {
    const rows = (await db.execute(sql`
      INSERT INTO "User" (email, "createdAt", "updatedAt", "subscriptionPlan")
      VALUES
        (${`guest-${stamp}`}, now() - interval '8 days', now() - interval '8 days', NULL),
        (${`guest-${stamp + 1}`}, now() - interval '1 day', now() - interval '1 day', NULL),
        (${`member-${stamp}@example.test`}, now() - interval '8 days', now() - interval '8 days', NULL),
        (${`guest-${stamp + 2}`}, now() - interval '8 days', now() - interval '8 days', 'starter')
      RETURNING id, email
    `)) as unknown as { email: string; id: string }[];
    staleGuestId = rows.find((row) => row.email === `guest-${stamp}`)?.id ?? "";
    freshGuestId =
      rows.find((row) => row.email === `guest-${stamp + 1}`)?.id ?? "";
    staleMemberId =
      rows.find((row) => row.email === `member-${stamp}@example.test`)?.id ??
      "";
    plannedGuestId =
      rows.find((row) => row.email === `guest-${stamp + 2}`)?.id ?? "";

    await db.execute(sql`
      INSERT INTO "Chat" (id, "createdAt", title, "userId", visibility)
      VALUES (gen_random_uuid(), now() - interval '8 days', 'Old guest chat', ${staleGuestId}, 'private')
    `);
    const chats = (await db.execute(sql`
      SELECT id FROM "Chat" WHERE "userId" = ${staleGuestId}
    `)) as unknown as { id: string }[];
    const chatId = chats[0]?.id;
    if (chatId) {
      await db.execute(sql`
        INSERT INTO "Message_v2" (id, "chatId", "createdAt", role, parts, attachments)
        VALUES (gen_random_uuid(), ${chatId}, now() - interval '8 days', 'user', '[]'::json, '[]'::json)
      `);
    }
  });

  after(async () => {
    await db.execute(sql`
      DELETE FROM "Message_v2"
      WHERE "chatId" IN (
        SELECT id FROM "Chat"
        WHERE "userId" IN (${staleGuestId}, ${freshGuestId}, ${staleMemberId}, ${plannedGuestId})
      )
    `);
    await db.execute(sql`
      DELETE FROM "Chat"
      WHERE "userId" IN (${staleGuestId}, ${freshGuestId}, ${staleMemberId}, ${plannedGuestId})
    `);
    await db.execute(sql`
      DELETE FROM "User"
      WHERE id IN (${staleGuestId}, ${freshGuestId}, ${staleMemberId}, ${plannedGuestId})
    `);
    await closeRateLimitClients();
  });

  it("never deletes a non-guest or a guest with a plan", async () => {
    assert.equal(await deleteStaleGuest(staleMemberId), false);
    assert.equal(await deleteStaleGuest(plannedGuestId), false);
    const remaining = (await db.execute(sql`
      SELECT id FROM "User"
      WHERE id IN (${staleMemberId}, ${plannedGuestId})
    `)) as unknown as { id: string }[];
    assert.equal(remaining.length, 2);
  });

  it("deletes a stale guest and the chat rows that belong to it", async () => {
    assert.equal(await deleteStaleGuest(staleGuestId), true);
    const users = (await db.execute(
      sql`SELECT id FROM "User" WHERE id = ${staleGuestId}`
    )) as unknown as { id: string }[];
    const chats = (await db.execute(
      sql`SELECT id FROM "Chat" WHERE "userId" = ${staleGuestId}`
    )) as unknown as { id: string }[];
    assert.equal(users.length, 0);
    assert.equal(chats.length, 0);
  });

  it("keeps a guest that was active in the last 7 days", async () => {
    if (process.env.REDIS_URL) {
      const { createClient } = await import("redis");
      const redis = createClient({ url: process.env.REDIS_URL });
      await redis.connect();
      await redis.del("yed:guest-cleanup:day");
      await redis.quit();
    }
    const result = await cleanupStaleGuests(new Date());
    assert.equal(result.skipped, false);
    const fresh = (await db.execute(
      sql`SELECT id FROM "User" WHERE id = ${freshGuestId}`
    )) as unknown as { id: string }[];
    assert.equal(fresh.length, 1);
  });
});
