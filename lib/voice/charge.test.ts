import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { eq, inArray, sql } from "drizzle-orm";
import { setPolarIngestForTests } from "@/lib/billing/overage";
import { db } from "@/lib/db/queries";
import { billingCharge, usageEvent, user, voiceCall } from "@/lib/db/schema";
import { recordCallMinutes } from "@/lib/voice/charge";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

after(async () => {
  setPolarIngestForTests(null);
  await db.$client.end({ timeout: 5 });
});

async function makePaidUser() {
  const rows = (await db.execute(sql`
    INSERT INTO "User" (email, "subscriptionPlan", "subscriptionStatus")
    VALUES (
      ${`call-charge-${Date.now()}-${Math.random()}@example.test`},
      'starter',
      'active'
    )
    RETURNING id
  `)) as unknown as { id: string }[];
  return rows[0].id;
}

describe("call minute billing", { skip: !hasDatabase }, () => {
  const userIds: string[] = [];

  after(async () => {
    if (userIds.length === 0) {
      return;
    }
    await db
      .delete(billingCharge)
      .where(inArray(billingCharge.userId, userIds));
    await db.delete(usageEvent).where(inArray(usageEvent.userId, userIds));
    await db.delete(voiceCall).where(inArray(voiceCall.userId, userIds));
    await db.delete(user).where(inArray(user.id, userIds));
  });

  it("propagates a Polar failure and retries with the same call key", async () => {
    const userId = await makePaidUser();
    userIds.push(userId);
    await db.insert(usageEvent).values({
      costUsd: 0,
      kind: "voice_minute",
      quantity: 400,
      userId,
    });
    const [call] = await db
      .insert(voiceCall)
      .values({
        direction: "outbound",
        durationSeconds: 120,
        fromNumber: "+15550001111",
        status: "completed",
        toNumber: "+15550002222",
        userId,
      })
      .returning({ id: voiceCall.id });

    const keys: string[] = [];
    let attempts = 0;
    setPolarIngestForTests((events) => {
      attempts += 1;
      for (const event of events) {
        keys.push(event.external_id ?? "");
      }
      if (attempts === 1) {
        return Promise.reject(new Error("polar timeout"));
      }
      return Promise.resolve();
    });

    await assert.rejects(
      () =>
        recordCallMinutes({
          callId: call.id,
          minutes: 2,
          userId,
        }),
      /polar timeout/
    );

    const usageAfterFailure = await db
      .select()
      .from(usageEvent)
      .where(eq(usageEvent.userId, userId));
    assert.equal(
      usageAfterFailure.filter((row) => row.kind === "call_overage").length,
      1
    );

    await recordCallMinutes({
      callId: call.id,
      minutes: 2,
      userId,
    });
    await recordCallMinutes({
      callId: call.id,
      minutes: 2,
      userId,
    });

    const usageAfterRetry = await db
      .select()
      .from(usageEvent)
      .where(eq(usageEvent.userId, userId));
    assert.equal(
      usageAfterRetry.filter((row) => row.kind === "call_overage").length,
      1
    );
    assert.deepEqual(keys, [
      `yed.call_minutes:${call.id}`,
      `yed.call_minutes:${call.id}`,
    ]);
  });
});
