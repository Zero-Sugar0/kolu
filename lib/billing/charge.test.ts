import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { eq, inArray, sql } from "drizzle-orm";
import { settleBillingCharge } from "@/lib/billing/charge";
import { extraNumberIdempotencyKey } from "@/lib/billing/charge-keys";
import { db } from "@/lib/db/queries";
import { billingCharge, usageEvent, user } from "@/lib/db/schema";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

after(async () => {
  await db.$client.end({ timeout: 5 });
});

async function makeUser() {
  const rows = (await db.execute(sql`
    INSERT INTO "User" (email)
    VALUES (${`billing-charge-${Date.now()}-${Math.random()}@example.test`})
    RETURNING id
  `)) as unknown as { id: string }[];
  return rows[0].id;
}

describe("billing charge outbox", { skip: !hasDatabase }, () => {
  const userIds: string[] = [];

  after(async () => {
    if (userIds.length === 0) {
      return;
    }
    await db
      .delete(billingCharge)
      .where(inArray(billingCharge.userId, userIds));
    await db.delete(usageEvent).where(inArray(usageEvent.userId, userIds));
    await db.delete(user).where(inArray(user.id, userIds));
  });

  it("retries Polar after usage was recorded and reuses the same key", async () => {
    const userId = await makeUser();
    userIds.push(userId);
    const period = "2026-12";
    const idempotencyKey = extraNumberIdempotencyKey(userId, period);
    const polarKeys: string[] = [];
    let polarAttempts = 0;

    const settle = () =>
      settleBillingCharge({
        idempotencyKey,
        kind: "extra_number",
        prepare: () => Promise.resolve({ cents: 125, quantity: 1 }),
        reportPolar: (payload) => {
          polarAttempts += 1;
          polarKeys.push(idempotencyKey);
          if (polarAttempts === 1) {
            return Promise.reject(new Error("polar timeout"));
          }
          assert.equal(payload.cents, 125);
          return Promise.resolve();
        },
        sourceId: period,
        userId,
        writeUsage: async (payload, tx) => {
          await tx.insert(usageEvent).values({
            costUsd: (payload.cents ?? 0) / 100,
            kind: "extra_number",
            quantity: payload.quantity ?? 1,
            userId,
          });
        },
      });

    await assert.rejects(settle, /polar timeout/);

    const [afterFailure] = await db
      .select()
      .from(billingCharge)
      .where(eq(billingCharge.idempotencyKey, idempotencyKey));
    assert.equal(afterFailure?.usageRecorded, true);
    assert.equal(afterFailure?.polarReported, false);

    const usageAfterFailure = await db
      .select()
      .from(usageEvent)
      .where(eq(usageEvent.userId, userId));
    assert.equal(usageAfterFailure.length, 1);

    await settle();
    await settle();

    const usageAfterRetry = await db
      .select()
      .from(usageEvent)
      .where(eq(usageEvent.userId, userId));
    assert.equal(usageAfterRetry.length, 1);
    assert.deepEqual(polarKeys, [idempotencyKey, idempotencyKey]);

    const [done] = await db
      .select()
      .from(billingCharge)
      .where(eq(billingCharge.idempotencyKey, idempotencyKey));
    assert.equal(done?.polarReported, true);
  });

  it("rejects a second row for the same owner and billing period", async () => {
    const userId = await makeUser();
    userIds.push(userId);
    await db.insert(billingCharge).values({
      idempotencyKey: extraNumberIdempotencyKey(userId, "2026-12"),
      kind: "extra_number",
      sourceId: "2026-12",
      userId,
    });
    await assert.rejects(() =>
      db.insert(billingCharge).values({
        idempotencyKey: `${extraNumberIdempotencyKey(userId, "2026-12")}:dup`,
        kind: "extra_number",
        sourceId: "2026-12",
        userId,
      })
    );
  });
});
