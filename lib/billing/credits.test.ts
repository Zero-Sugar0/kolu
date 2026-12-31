import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { eq, inArray, sql } from "drizzle-orm";
import {
  creditStatus,
  releaseCredits,
  reserveCredits,
} from "@/lib/billing/credits";
import { db } from "@/lib/db/queries";
import {
  chat,
  chatCreditPeriod,
  chatCreditReservation,
  creditTopUp,
  creditTopUpDebit,
  message,
  ownerNotice,
  user,
} from "@/lib/db/schema";

// Reservation checks against a real database (POSTGRES_URL). They skip without one.
const hasDatabase = Boolean(process.env.POSTGRES_URL);

after(async () => {
  await db.$client.end({ timeout: 5 });
});

const DAY_MS = 24 * 60 * 60 * 1000;

async function makeUser(plan: string | null) {
  const now = Date.now();
  const rows = await insertUser(
    () =>
      db.execute(sql`
    INSERT INTO "User" (email, "subscriptionPlan", "subscriptionStatus",
      "subscriptionPeriodStartsAt", "subscriptionPeriodEndsAt")
    VALUES (
      ${`credit-${now}-${Math.random()}@example.test`},
      ${plan},
      ${plan ? "active" : null},
      ${new Date(now - 10 * DAY_MS).toISOString()}::timestamptz,
      ${new Date(now + 20 * DAY_MS).toISOString()}::timestamptz
    )
    RETURNING id
  `) as unknown as Promise<{ id: string }[]>
  );
  return rows[0].id;
}

// Runs an insert and reports the database's own error text, not drizzle's wrapper.
async function insertUser(run: () => Promise<{ id: string }[]>) {
  try {
    return await run();
  } catch (error) {
    const { cause } = error as { cause?: { message?: string } };
    const detail = cause?.message ?? String(error);
    throw new Error(`test user insert failed: ${detail}`, { cause: error });
  }
}

async function removeUsers(userIds: string[]) {
  await db
    .delete(creditTopUpDebit)
    .where(inArray(creditTopUpDebit.userId, userIds));
  await db.delete(creditTopUp).where(inArray(creditTopUp.userId, userIds));
  await db
    .delete(chatCreditReservation)
    .where(inArray(chatCreditReservation.userId, userIds));
  await db
    .delete(chatCreditPeriod)
    .where(inArray(chatCreditPeriod.userId, userIds));
  await db.delete(ownerNotice).where(inArray(ownerNotice.userId, userIds));
  const chats = await db
    .select({ id: chat.id })
    .from(chat)
    .where(inArray(chat.userId, userIds));
  if (chats.length > 0) {
    await db.delete(message).where(
      inArray(
        message.chatId,
        chats.map((row) => row.id)
      )
    );
    await db.delete(chat).where(inArray(chat.userId, userIds));
  }
  await db.delete(user).where(inArray(user.id, userIds));
}

describe("chat credit reservations", { skip: !hasDatabase }, () => {
  const userIds: string[] = [];

  after(async () => {
    await removeUsers(userIds);
  });

  it("never spends past the plan total, even under concurrency", async () => {
    // Business has 10000 credits. Each reservation is 27, so 370 fit (9990). 400 are tried.
    const userId = await makeUser("business");
    userIds.push(userId);

    const results = await Promise.all(
      Array.from({ length: 400 }, () => reserveCredits({ credits: 27, userId }))
    );
    const accepted = results.filter((result) => result.ok).length;
    assert.equal(accepted, 370);

    const status = await creditStatus(userId);
    assert.equal(status.used, 370 * 27);
    assert.ok(status.left >= 0);
    assert.ok(status.left < 27);
  });

  it("refuses a reservation for an owner with no plan, and writes nothing", async () => {
    const userId = await makeUser(null);
    userIds.push(userId);

    const result = await reserveCredits({ credits: 1, userId });
    assert.deepEqual(result, { code: "plan:chat", ok: false });

    const rows = await db
      .select({ used: chatCreditPeriod.used })
      .from(chatCreditPeriod)
      .where(eq(chatCreditPeriod.userId, userId));
    assert.equal(rows.length, 0);
  });

  it("gives back a reservation, and never goes below zero", async () => {
    const userId = await makeUser("growth");
    userIds.push(userId);

    const reserved = await reserveCredits({ credits: 7, userId });
    assert.ok(reserved.ok);
    if (!reserved.ok) {
      return;
    }

    await releaseCredits({
      credits: 7,
      periodStart: reserved.periodStart,
      userId,
    });
    assert.equal((await creditStatus(userId)).used, 0);

    await releaseCredits({
      credits: 7,
      periodStart: reserved.periodStart,
      userId,
    });
    assert.equal((await creditStatus(userId)).used, 0);
  });

  it("charges a workflow step once when the same reservation key is retried", async () => {
    const userId = await makeUser("growth");
    userIds.push(userId);

    const first = await reserveCredits({
      credits: 7,
      reservationKey: `step-${userId}`,
      userId,
    });
    const second = await reserveCredits({
      credits: 7,
      reservationKey: `step-${userId}`,
      userId,
    });
    assert.equal(first.ok, true);
    assert.equal(second.ok, true);
    assert.equal((await creditStatus(userId)).used, 7);
  });

  it("spends the plan pool before older top-up credits", async () => {
    const userId = await makeUser("starter");
    userIds.push(userId);
    await db.insert(creditTopUp).values({
      credits: 100,
      polarOrderId: `order-${userId}`,
      productId: "prod_topup",
      remainingCredits: 100,
      userId,
    });
    const reserved = await reserveCredits({ credits: 1500, userId });
    assert.equal(reserved.ok, true);
    const afterPlan = await creditStatus(userId);
    assert.equal(afterPlan.used, 1500);
    assert.equal(afterPlan.topUpLeft, 100);

    const fromTopUp = await reserveCredits({ credits: 40, userId });
    assert.equal(fromTopUp.ok, true);
    const afterTopUp = await creditStatus(userId);
    assert.equal(afterTopUp.topUpLeft, 60);
    assert.equal(afterTopUp.left, 60);
  });
});
