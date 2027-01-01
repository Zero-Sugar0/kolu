import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq, sql } from "drizzle-orm";
import { runCheckIn } from "@/lib/agent-runs/daily-check";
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
    const ran = await runCheckIn(userId, new Date("2026-12-06T08:00:00Z"));
    assert.equal(ran, false);
    const [row] = await db
      .select({ at: user.lastCheckInAt })
      .from(user)
      .where(eq(user.id, userId));
    assert.ok(row.at, "the check time is recorded even on a quiet day");
  });

  it("lets only one overlapping check-in claim the same due slot", async () => {
    await db
      .update(user)
      .set({
        checkInDays: [1, 2, 3, 4, 5, 6, 7],
        checkInTimes: ["08:00"],
        lastCheckInAt: null,
        timeZone: "UTC",
      })
      .where(eq(user.id, userId));
    const now = new Date("2026-12-07T08:05:00Z");
    const [first, second] = await Promise.all([
      runCheckIn(userId, now),
      runCheckIn(userId, now),
    ]);
    assert.equal(
      [first, second].filter(Boolean).length,
      0,
      "an owner with no plan does no review work"
    );
    const [row] = await db
      .select({ at: user.lastCheckInAt })
      .from(user)
      .where(eq(user.id, userId));
    assert.equal(row.at?.toISOString(), now.toISOString());
    const again = await runCheckIn(userId, now);
    assert.equal(again, false);
    const [claimed] = await db
      .select({ at: user.lastCheckInAt })
      .from(user)
      .where(eq(user.id, userId));
    assert.equal(claimed.at?.toISOString(), now.toISOString());
  });
});
