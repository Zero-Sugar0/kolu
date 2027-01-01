import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { eq, inArray, sql } from "drizzle-orm";
import { setPolarIngestForTests } from "@/lib/billing/overage";
import { db } from "@/lib/db/queries";
import { billingCharge, meeting, usageEvent, user } from "@/lib/db/schema";
import { recordMeetingUsage, splitMeetingOverage } from "@/lib/usage/usage";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

after(async () => {
  setPolarIngestForTests(null);
  await db.$client.end({ timeout: 5 });
});

async function makePaidUser() {
  const rows = (await db.execute(sql`
    INSERT INTO "User" (email, "subscriptionPlan", "subscriptionStatus")
    VALUES (
      ${`meeting-charge-${Date.now()}-${Math.random()}@example.test`},
      'starter',
      'active'
    )
    RETURNING id
  `)) as unknown as { id: string }[];
  return rows[0].id;
}

describe("meeting overage billing", { skip: !hasDatabase }, () => {
  const userIds: string[] = [];

  after(async () => {
    if (userIds.length === 0) {
      return;
    }
    await db
      .delete(billingCharge)
      .where(inArray(billingCharge.userId, userIds));
    await db.delete(usageEvent).where(inArray(usageEvent.userId, userIds));
    await db.delete(meeting).where(inArray(meeting.userId, userIds));
    await db.delete(user).where(inArray(user.id, userIds));
  });

  it("throws when the usage split cannot be read", async () => {
    await assert.rejects(() =>
      splitMeetingOverage({
        hours: 1,
        userId: "not-a-uuid",
      })
    );
    await assert.rejects(() =>
      recordMeetingUsage({
        hours: 1,
        meetingId: "00000000-0000-4000-8000-000000000001",
        userId: "not-a-uuid",
      })
    );
  });

  it("retries Polar after a partial meeting charge without recording hours twice", async () => {
    const userId = await makePaidUser();
    userIds.push(userId);
    await db.insert(usageEvent).values({
      costUsd: 0,
      kind: "meeting_hour",
      quantity: 2,
      userId,
    });
    const [row] = await db
      .insert(meeting)
      .values({
        botId: `bot-bill-${Date.now()}`,
        botName: "Yed",
        endedAt: new Date(),
        meetingUrl: "https://meet.example/bill",
        status: "done",
        userId,
      })
      .returning({ id: meeting.id });

    const keys: string[] = [];
    let attempts = 0;
    setPolarIngestForTests((events) => {
      attempts += 1;
      for (const event of events) {
        keys.push(event.external_id ?? "");
        assert.equal(event.metadata.minutes, 60);
      }
      if (attempts === 1) {
        return Promise.reject(new Error("polar timeout"));
      }
      return Promise.resolve();
    });

    await assert.rejects(
      () =>
        recordMeetingUsage({
          hours: 1,
          meetingId: row.id,
          userId,
        }),
      /polar timeout/
    );

    await recordMeetingUsage({
      hours: 1,
      meetingId: row.id,
      userId,
    });

    const hours = await db
      .select()
      .from(usageEvent)
      .where(eq(usageEvent.userId, userId));
    assert.equal(
      hours.filter((event) => event.kind === "meeting_hour").length,
      2
    );
    assert.deepEqual(keys, [
      `yed.meeting_minutes:${row.id}`,
      `yed.meeting_minutes:${row.id}`,
    ]);
  });
});
