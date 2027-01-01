import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { usageEvent, user } from "@/lib/db/schema";
import { splitMeetingOverage } from "@/lib/usage/usage";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

after(async () => {
  await db.$client.end({ timeout: 5 });
});

describe("billing cycle meeting allowance", { skip: !hasDatabase }, () => {
  const userIds: string[] = [];

  after(async () => {
    if (userIds.length === 0) {
      return;
    }
    await db.delete(usageEvent).where(inArray(usageEvent.userId, userIds));
    await db.delete(user).where(inArray(user.id, userIds));
  });

  it("does not give a mid-month subscriber a second meeting allowance on the UTC month", async () => {
    const periodStart = new Date("2026-12-17T09:30:00Z");
    const periodEnd = new Date("2027-01-17T09:30:00Z");
    const rows = (await db.execute(sql`
      INSERT INTO "User" (email, "subscriptionPlan", "subscriptionStatus",
        "subscriptionPeriodStartsAt", "subscriptionPeriodEndsAt")
      VALUES (
        ${`cycle-${Date.now()}@example.test`},
        'starter',
        'active',
        ${periodStart.toISOString()}::timestamptz,
        ${periodEnd.toISOString()}::timestamptz
      )
      RETURNING id
    `)) as unknown as { id: string }[];
    const userId = rows[0].id;
    userIds.push(userId);
    await db.insert(usageEvent).values({
      costUsd: 0,
      createdAt: new Date("2026-12-20T12:00:00Z"),
      kind: "meeting_hour",
      quantity: 2,
      userId,
    });

    const split = await splitMeetingOverage({ hours: 1, userId });
    assert.equal(split.overageHours, 1);
  });
});
