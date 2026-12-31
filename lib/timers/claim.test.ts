import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { agentTimer, user } from "@/lib/db/schema";
import {
  claimRecurringTimer,
  claimTimerDelivery,
  RECURRING_FIRE_LEASE_MS,
  recordRecurringRun,
} from "@/lib/timers/service";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

after(async () => {
  if (hasDatabase) {
    await db.$client.end({ timeout: 5 });
  }
});

async function makeUser() {
  const rows = (await db.execute(sql`
    INSERT INTO "User" (email)
    VALUES (${`recur-${Date.now()}-${Math.random()}@example.test`})
    RETURNING id
  `)) as unknown as { id: string }[];
  return rows[0].id;
}

describe("recurring timer claim", { skip: !hasDatabase }, () => {
  it("lets only one delivery claim a scheduled recurring timer", async () => {
    const userId = await makeUser();
    const [timer] = await db
      .insert(agentTimer)
      .values({
        cron: "0 * * * *",
        kind: "check",
        label: "Hourly commitments",
        payload: "Check open commitments",
        status: "scheduled",
        userId,
      })
      .returning();
    const [first, second] = await Promise.all([
      claimRecurringTimer(timer.id),
      claimRecurringTimer(timer.id),
    ]);
    const claimed = [first, second].filter(Boolean);
    assert.equal(claimed.length, 1);
    assert.equal(claimed.at(0)?.status, "firing");

    await recordRecurringRun(timer.id, { result: "Checked." });
    const [row] = await db
      .select()
      .from(agentTimer)
      .where(eq(agentTimer.id, timer.id));
    assert.equal(row?.status, "scheduled");

    await db.delete(agentTimer).where(eq(agentTimer.userId, userId));
    await db.delete(user).where(eq(user.id, userId));
  });

  it("posts one delivery for the same fire instant", async () => {
    const userId = await makeUser();
    const firedAt = new Date("2026-12-31T10:00:00.000Z");
    const [timer] = await db
      .insert(agentTimer)
      .values({
        cron: "0 * * * *",
        firedAt,
        kind: "check",
        label: "Hourly commitments",
        payload: "Check open commitments",
        status: "firing",
        userId,
      })
      .returning();
    assert.equal(await claimTimerDelivery(timer.id, firedAt), true);
    assert.equal(await claimTimerDelivery(timer.id, firedAt), false);

    await db.delete(agentTimer).where(eq(agentTimer.userId, userId));
    await db.delete(user).where(eq(user.id, userId));
  });

  it("reclaims a recurring fire that stayed firing past the lease", async () => {
    const userId = await makeUser();
    const firedAt = new Date("2026-12-31T10:00:00.000Z");
    const stale = new Date(Date.now() - RECURRING_FIRE_LEASE_MS - 1000);
    const [timer] = await db
      .insert(agentTimer)
      .values({
        cron: "0 * * * *",
        firedAt,
        kind: "check",
        label: "Hourly commitments",
        payload: "Check open commitments",
        status: "firing",
        updatedAt: stale,
        userId,
      })
      .returning();
    const reclaimed = await claimRecurringTimer(timer.id);
    assert.ok(reclaimed);
    assert.equal(reclaimed.firedAt?.toISOString(), firedAt.toISOString());

    await db.delete(agentTimer).where(eq(agentTimer.userId, userId));
    await db.delete(user).where(eq(user.id, userId));
  });
});
