import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq, sql } from "drizzle-orm";
import { runDailyCheck } from "@/lib/agent-runs/daily-check";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";

// Runs only against a real database (POSTGRES_URL).
const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("daily check", { skip: !hasDatabase }, () => {
  let userId: string;
  const tag = `daily-${Date.now()}`;

  before(async () => {
    const rows = (await db.execute(
      sql`INSERT INTO "User" (email, "timeZone") VALUES (${`${tag}@example.test`}, 'UTC') RETURNING id`
    )) as unknown as { id: string }[];
    userId = rows[0].id;
  });

  after(async () => {
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });

  it("does nothing, and calls no model, when there is nothing to review", async () => {
    const ran = await runDailyCheck(userId, new Date("2026-12-06T08:00:00Z"));
    assert.equal(ran, false);
    const [row] = await db
      .select({ at: user.lastDailyCheckAt })
      .from(user)
      .where(eq(user.id, userId));
    assert.ok(row.at, "the check time is recorded even on a quiet day");
  });
});
