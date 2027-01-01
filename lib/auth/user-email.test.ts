import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import { createUser, db, getUser } from "@/lib/db/queries";
import { isUniqueViolation } from "@/lib/db/unique-violation";

const hasDatabase = Boolean(process.env.POSTGRES_URL);
const migrationSql = readFileSync(
  new URL("../db/migrations/0096_broad_star_brand.sql", import.meta.url),
  "utf8"
);
const billingMigrationSql = readFileSync(
  new URL("../db/migrations/0097_wet_silver_surfer.sql", import.meta.url),
  "utf8"
);

function migrationStatements(source: string): string {
  return source.replaceAll("--> statement-breakpoint", "");
}

async function withIsolatedDatabase(
  run: (isolated: postgres.Sql) => Promise<void>
) {
  const url = process.env.POSTGRES_URL;
  assert.ok(url);
  const admin = postgres(url, { max: 1 });
  const dbName = `yed_email_precheck_${Date.now()}_${Math.floor(Math.random() * 1_000_000)}`;
  try {
    await admin.unsafe(`CREATE DATABASE ${dbName}`);
  } finally {
    await admin.end({ timeout: 1 });
  }

  const isolatedUrl = url.replace(/\/[^/?]+(\?|$)/, `/${dbName}$1`);
  const isolated = postgres(isolatedUrl, { max: 1 });
  try {
    await isolated.unsafe(`
      CREATE TABLE "User" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "email" varchar(64) NOT NULL,
        "createdAt" timestamp DEFAULT now() NOT NULL
      )
    `);
    await run(isolated);
  } finally {
    await isolated.end({ timeout: 1 });
    const dropper = postgres(url, { max: 1 });
    try {
      await dropper.unsafe(`DROP DATABASE IF EXISTS ${dbName}`);
    } finally {
      await dropper.end({ timeout: 1 });
    }
  }
}

describe("user email uniqueness migration", () => {
  it("rewrites duplicate guest emails, still aborts on real duplicates, and never deletes rows", () => {
    assert.match(migrationSql, /duplicate or case-variant emails exist/);
    assert.match(migrationSql, /No accounts were deleted/);
    assert.match(migrationSql, /RAISE EXCEPTION/);
    assert.match(migrationSql, /all_guests/);
    assert.match(migrationSql, /target\.email \|\| '-' \|\| target\.id::text/);
    assert.doesNotMatch(migrationSql, /DELETE FROM "User"/i);
    assert.match(
      migrationSql,
      /CREATE UNIQUE INDEX IF NOT EXISTS "User_email_lower_idx"/
    );
  });
});

describe("user email lookup and races", { skip: !hasDatabase }, () => {
  const stamp = Date.now();
  const stored = `ada-${stamp}@example.test`;
  const raced = `race-${stamp}@example.test`;
  const createdIds: string[] = [];

  before(async () => {
    await createUser(stored, "password1", "Ada");
    const [row] = await getUser(stored);
    if (row) {
      createdIds.push(row.id);
    }
  });

  after(async () => {
    if (createdIds.length === 0) {
      return;
    }
    await db.execute(
      sql`DELETE FROM "User" WHERE email IN (${stored}, ${`casey-${stamp}@example.test`}, ${raced})`
    );
  });

  it("finds an account when the sign-in address uses different casing", async () => {
    const [found] = await getUser(`Ada-${stamp}@Example.TEST`);
    assert.ok(found);
    assert.equal(found.email, stored);
  });

  it("stores a newly created address in lowercase", async () => {
    const mixed = `Casey-${stamp}@Example.TEST`;
    await createUser(mixed, "password1", "Casey");
    const [found] = await getUser(mixed);
    assert.ok(found);
    createdIds.push(found.id);
    assert.equal(found.email, mixed.toLowerCase());
  });

  it("lets only one of two concurrent inserts keep the same address", async () => {
    const results = await Promise.allSettled([
      createUser(raced, "password1", "One"),
      createUser(raced.toUpperCase(), "password1", "Two"),
    ]);
    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected");
    assert.equal(fulfilled.length, 1);
    assert.equal(rejected.length, 1);
    const reason =
      rejected[0] && rejected[0].status === "rejected"
        ? rejected[0].reason
        : null;
    assert.equal(isUniqueViolation(reason), true);

    const rows = await getUser(raced);
    assert.equal(rows.length, 1);
    if (rows[0]) {
      createdIds.push(rows[0].id);
    }
  });
});

describe("user email unique migration pre-check", {
  skip: !hasDatabase,
}, () => {
  it("aborts on case-variant duplicates and leaves both rows in place", async () => {
    await withIsolatedDatabase(async (isolated) => {
      await isolated`
        INSERT INTO "User" (email) VALUES ('Dup@Example.test'), ('dup@example.test')
      `;
      await assert.rejects(
        () => isolated.unsafe(migrationStatements(migrationSql)),
        /duplicate or case-variant emails exist/
      );
      const remaining = await isolated`SELECT email FROM "User" ORDER BY email`;
      assert.equal(remaining.length, 2);
    });
  });

  it("rewrites later duplicate guest rows, keeps every account, then applies 0097", async () => {
    await withIsolatedDatabase(async (isolated) => {
      const older = "8a7eda7b-5b90-4f88-82fd-c8c5cdd78f4e";
      const newer = "fc3cbc21-93f5-4c05-9c59-56cd1f79d9bd";
      await isolated`
        INSERT INTO "User" (id, email, "createdAt") VALUES
          (${older}::uuid, 'guest-1798077538669', '2026-01-01 00:00:00'),
          (${newer}::uuid, 'guest-1798077538669', '2026-01-01 00:00:01'),
          (gen_random_uuid(), 'owner@example.test', '2026-01-02 00:00:00')
      `;

      await isolated.unsafe(migrationStatements(migrationSql));

      const rows = await isolated<
        { id: string; email: string }[]
      >`SELECT id::text AS id, email FROM "User" ORDER BY "createdAt", id`;
      assert.equal(rows.length, 3);
      assert.equal(rows[0]?.id, older);
      assert.equal(rows[0]?.email, "guest-1798077538669");
      assert.equal(rows[1]?.id, newer);
      assert.equal(rows[1]?.email, `guest-1798077538669-${newer}`);
      assert.equal(rows[2]?.email, "owner@example.test");

      const indexes = await isolated`
        SELECT indexname FROM pg_indexes
        WHERE tablename = 'User' AND indexname = 'User_email_lower_idx'
      `;
      assert.equal(indexes.length, 1);

      await isolated.unsafe(migrationStatements(billingMigrationSql));
      const billing = await isolated`
        SELECT tablename FROM pg_tables WHERE tablename = 'BillingCharge'
      `;
      assert.equal(billing.length, 1);
    });
  });
});
