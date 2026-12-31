import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { eq, inArray, sql } from "drizzle-orm";
import {
  extraNumberIdempotencyKey,
  utcBillingPeriod,
} from "@/lib/billing/charge-keys";
import { setPolarIngestForTests } from "@/lib/billing/overage";
import { db } from "@/lib/db/queries";
import {
  billingCharge,
  usageEvent,
  user,
  voicePhoneNumber,
} from "@/lib/db/schema";
import { billExtraNumbers } from "@/lib/voice/number-billing";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

after(async () => {
  setPolarIngestForTests(null);
  await db.$client.end({ timeout: 5 });
});

async function makePaidUser() {
  const rows = (await db.execute(sql`
    INSERT INTO "User" (email, "subscriptionPlan", "subscriptionStatus")
    VALUES (
      ${`number-bill-${Date.now()}-${Math.random()}@example.test`},
      'starter',
      'active'
    )
    RETURNING id
  `)) as unknown as { id: string }[];
  return rows[0].id;
}

describe("extra-number monthly billing", { skip: !hasDatabase }, () => {
  const userIds: string[] = [];

  after(async () => {
    if (userIds.length === 0) {
      return;
    }
    await db
      .delete(billingCharge)
      .where(inArray(billingCharge.userId, userIds));
    await db.delete(usageEvent).where(inArray(usageEvent.userId, userIds));
    await db
      .delete(voicePhoneNumber)
      .where(inArray(voicePhoneNumber.userId, userIds));
    await db.delete(user).where(inArray(user.id, userIds));
  });

  it("does not send a second Polar charge when the monthly job retries", async () => {
    const userId = await makePaidUser();
    userIds.push(userId);
    const stamp = Date.now();
    await db.insert(voicePhoneNumber).values([
      {
        e164: `+1555${String(stamp).slice(-7)}`,
        monthlyCostCents: 100,
        priceCents: 115,
        twilioSid: `PN-included-${stamp}`,
        userId,
      },
      {
        e164: `+1556${String(stamp).slice(-7)}`,
        monthlyCostCents: 100,
        priceCents: 115,
        twilioSid: `PN-extra-${stamp}`,
        userId,
      },
    ]);

    const keys: string[] = [];
    let failedOnce = false;
    setPolarIngestForTests((events) => {
      for (const event of events) {
        if (event.external_customer_id !== userId) {
          continue;
        }
        keys.push(event.external_id ?? "");
        if (!failedOnce) {
          failedOnce = true;
          return Promise.reject(new Error("polar timeout"));
        }
      }
      return Promise.resolve();
    });

    const now = new Date("2026-12-01T03:00:00Z");
    const effects = {
      notify: () => Promise.resolve(),
      release: () => Promise.resolve(),
    };

    await assert.rejects(() => billExtraNumbers(effects, now), /polar timeout/);

    await billExtraNumbers(effects, now);
    await billExtraNumbers(effects, now);

    const usage = await db
      .select()
      .from(usageEvent)
      .where(eq(usageEvent.userId, userId));
    assert.equal(usage.filter((row) => row.kind === "extra_number").length, 1);

    const period = utcBillingPeriod(now);
    assert.deepEqual(keys, [
      extraNumberIdempotencyKey(userId, period),
      extraNumberIdempotencyKey(userId, period),
    ]);

    const [charge] = await db
      .select()
      .from(billingCharge)
      .where(eq(billingCharge.userId, userId));
    assert.equal(charge?.sourceId, period);
    assert.equal(charge?.polarReported, true);
  });
});
