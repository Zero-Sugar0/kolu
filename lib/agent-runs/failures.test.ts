import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq, sql } from "drizzle-orm";
import {
  clearOwnerFailures,
  recordOwnerFailure,
} from "@/lib/agent-runs/failures";
import {
  isSuspended,
  MAX_CONSECUTIVE_FAILURES,
} from "@/lib/agent-runs/owner-due";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";

// Runs only against a real database (POSTGRES_URL).
const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("owner failure count", { skip: !hasDatabase }, () => {
  let userId: string;

  before(async () => {
    const rows = (await db.execute(
      sql`INSERT INTO "User" (email) VALUES (${`fail-${Date.now()}@example.test`}) RETURNING id`
    )) as unknown as { id: string }[];
    userId = rows[0].id;
  });

  after(async () => {
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });

  it("suspends an owner after repeated failures and lifts it after a clean run", async () => {
    for (let i = 0; i < MAX_CONSECUTIVE_FAILURES; i += 1) {
      // biome-ignore lint/performance/noAwaitInLoops: each failure is counted in order
      await recordOwnerFailure(userId);
    }
    const [row] = await db
      .select({
        failedAt: user.proactiveFailedAt,
        failures: user.proactiveFailures,
      })
      .from(user)
      .where(eq(user.id, userId));
    assert.equal(row.failures, MAX_CONSECUTIVE_FAILURES);
    assert.equal(
      isSuspended({
        failedAt: row.failedAt,
        failures: row.failures,
        now: new Date(),
      }),
      true
    );

    await clearOwnerFailures(userId);
    const [cleared] = await db
      .select({ failures: user.proactiveFailures })
      .from(user)
      .where(eq(user.id, userId));
    assert.equal(cleared.failures, 0);
  });
});
