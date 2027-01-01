import "server-only";

import { and, asc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { topUpPackForProductId } from "@/lib/billing/topup-packs";
import { db } from "@/lib/db/queries";
import { creditTopUp } from "@/lib/db/schema";

export async function topUpBalance(
  userId: string,
  now: Date = new Date()
): Promise<number> {
  const [row] = await db
    .select({
      total: sql<number>`coalesce(sum(${creditTopUp.remainingCredits}), 0)::int`,
    })
    .from(creditTopUp)
    .where(
      and(
        eq(creditTopUp.userId, userId),
        isNull(creditTopUp.refundedAt),
        gt(creditTopUp.remainingCredits, 0),
        or(isNull(creditTopUp.expiresAt), gt(creditTopUp.expiresAt, now))
      )
    );
  return Number(row?.total ?? 0);
}

export async function grantTopUp(input: {
  polarOrderId: string;
  productId: string;
  userId: string;
}): Promise<"granted" | "duplicate" | "ignored"> {
  const pack = topUpPackForProductId(input.productId);
  if (!pack) {
    return "ignored";
  }
  const [existing] = await db
    .select({
      id: creditTopUp.id,
      refundedAt: creditTopUp.refundedAt,
    })
    .from(creditTopUp)
    .where(eq(creditTopUp.polarOrderId, input.polarOrderId))
    .limit(1);
  if (existing?.refundedAt) {
    return "ignored";
  }
  const inserted = await db
    .insert(creditTopUp)
    .values({
      credits: pack.credits,
      polarOrderId: input.polarOrderId,
      productId: input.productId,
      remainingCredits: pack.credits,
      userId: input.userId,
    })
    .onConflictDoNothing({ target: creditTopUp.polarOrderId })
    .returning({ id: creditTopUp.id });
  return inserted.length > 0 ? "granted" : "duplicate";
}

// Removes unused credits from a refunded pack. Credits already spent stay spent.
export async function refundTopUp(input: {
  polarOrderId: string;
  productId: string;
  userId: string;
}): Promise<boolean> {
  const updated = await db
    .update(creditTopUp)
    .set({ refundedAt: new Date(), remainingCredits: 0 })
    .where(
      and(
        eq(creditTopUp.polarOrderId, input.polarOrderId),
        isNull(creditTopUp.refundedAt)
      )
    )
    .returning({ id: creditTopUp.id });
  if (updated.length > 0) {
    return true;
  }
  const pack = topUpPackForProductId(input.productId);
  if (!pack) {
    return false;
  }
  await db
    .insert(creditTopUp)
    .values({
      credits: pack.credits,
      polarOrderId: input.polarOrderId,
      productId: input.productId,
      refundedAt: new Date(),
      remainingCredits: 0,
      userId: input.userId,
    })
    .onConflictDoNothing({ target: creditTopUp.polarOrderId });
  return true;
}

export async function openTopUps(userId: string, now: Date = new Date()) {
  return await db
    .select()
    .from(creditTopUp)
    .where(
      and(
        eq(creditTopUp.userId, userId),
        isNull(creditTopUp.refundedAt),
        gt(creditTopUp.remainingCredits, 0),
        or(isNull(creditTopUp.expiresAt), gt(creditTopUp.expiresAt, now))
      )
    )
    .orderBy(asc(creditTopUp.purchasedAt), asc(creditTopUp.id));
}
