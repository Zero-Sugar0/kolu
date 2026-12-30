import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import {
  accountPurgeDryRun,
  accountPurgeEnabled,
  ownersDueForPurge,
  purgeClosedAccount,
} from "@/lib/account/purge";
import { db } from "@/lib/db/queries";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("account purge gate", () => {
  it("stays dry-run unless ACCOUNT_PURGE_ENABLED is true", () => {
    const previous = process.env.ACCOUNT_PURGE_ENABLED;
    delete process.env.ACCOUNT_PURGE_ENABLED;
    assert.equal(accountPurgeEnabled(), false);
    assert.equal(accountPurgeDryRun(false), true);
    process.env.ACCOUNT_PURGE_ENABLED = "true";
    assert.equal(accountPurgeEnabled(), true);
    assert.equal(accountPurgeDryRun(false), false);
    assert.equal(accountPurgeDryRun(true), true);
    if (previous === undefined) {
      delete process.env.ACCOUNT_PURGE_ENABLED;
    } else {
      process.env.ACCOUNT_PURGE_ENABLED = previous;
    }
  });
});

describe("closed account purge", { skip: !hasDatabase }, () => {
  let dueId: string;
  let recentId: string;

  before(async () => {
    const stamp = Date.now();
    const rows = (await db.execute(sql`
      INSERT INTO "User" (email, "deletionRequestedAt")
      VALUES
        (${`purge-due-${stamp}@example.test`}, now() - interval '40 days'),
        (${`purge-recent-${stamp}@example.test`}, now() - interval '2 days')
      RETURNING id, email
    `)) as unknown as { email: string; id: string }[];
    dueId = rows.find((row) => row.email.startsWith("purge-due"))?.id ?? "";
    recentId =
      rows.find((row) => row.email.startsWith("purge-recent"))?.id ?? "";
  });

  after(async () => {
    await db.execute(
      sql`DELETE FROM "User" WHERE id = ${dueId} OR id = ${recentId}`
    );
  });

  it("lists only accounts past the grace period", async () => {
    const due = await ownersDueForPurge();
    assert.ok(due.some((row) => row.id === dueId));
    assert.equal(
      due.some((row) => row.id === recentId),
      false
    );
  });

  it("dry-run leaves the account in place", async () => {
    const result = await purgeClosedAccount(dueId, { dryRun: true });
    assert.equal(result.deleted, false);
    const rows = (await db.execute(
      sql`SELECT id FROM "User" WHERE id = ${dueId}`
    )) as unknown as { id: string }[];
    assert.equal(rows.length, 1);
  });

  it("keeps the user row when an owned table cannot be cleared", async () => {
    const stamp = Date.now();
    const rows = (await db.execute(sql`
      INSERT INTO "User" (email, "deletionRequestedAt")
      VALUES (${`purge-blocked-${stamp}@example.test`}, now() - interval '40 days')
      RETURNING id
    `)) as unknown as { id: string }[];
    const blockedId = rows[0]?.id ?? "";
    await db.execute(sql`DROP TABLE IF EXISTS "PurgeFailProbe"`);
    await db.execute(sql`
      CREATE TABLE "PurgeFailProbe" (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" uuid NOT NULL
      )
    `);
    await db.execute(sql`
      CREATE OR REPLACE FUNCTION purge_fail_probe() RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'probe delete blocked';
      END;
      $$ LANGUAGE plpgsql
    `);
    await db.execute(sql`
      CREATE TRIGGER purge_fail_probe_delete
      BEFORE DELETE ON "PurgeFailProbe"
      FOR EACH ROW EXECUTE FUNCTION purge_fail_probe()
    `);
    await db.execute(
      sql`INSERT INTO "PurgeFailProbe" ("userId") VALUES (${blockedId})`
    );
    try {
      const result = await purgeClosedAccount(blockedId);
      assert.equal(result.deleted, false);
      assert.ok(result.failures.includes("PurgeFailProbe"));
      const kept = (await db.execute(
        sql`SELECT id FROM "User" WHERE id = ${blockedId}`
      )) as unknown as { id: string }[];
      assert.equal(kept.length, 1);
    } finally {
      await db.execute(
        sql`DROP TRIGGER IF EXISTS purge_fail_probe_delete ON "PurgeFailProbe"`
      );
      await db.execute(sql`DROP FUNCTION IF EXISTS purge_fail_probe()`);
      await db.execute(sql`DROP TABLE IF EXISTS "PurgeFailProbe"`);
      await db.execute(sql`DELETE FROM "User" WHERE id = ${blockedId}`);
    }
  });

  it("deletes a due account and is safe to run twice", async () => {
    await purgeClosedAccount(dueId);
    await purgeClosedAccount(dueId);
    const rows = (await db.execute(
      sql`SELECT id FROM "User" WHERE id = ${dueId}`
    )) as unknown as { id: string }[];
    assert.equal(rows.length, 0);
  });
});
