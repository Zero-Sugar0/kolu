import "server-only";

import { randomUUID } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { decideChatAccess } from "@/lib/billing/access-rules";
import {
  billingPeriod,
  creditCostFor,
  PLAN_CREDITS,
} from "@/lib/billing/credit-rules";
import type { PlanId } from "@/lib/billing/plans";
import { entitledPlan } from "@/lib/billing/subscription-events";
import { getSubscription } from "@/lib/billing/subscriptions";
import { topUpBalance } from "@/lib/billing/topups";
import { db } from "@/lib/db/queries";
import {
  chatCreditPeriod,
  chatCreditReservation,
  creditTopUp,
  creditTopUpDebit,
} from "@/lib/db/schema";

// Credits are kept in one counter row per user per billing cycle. A reservation
// spends the plan pool first, then prepaid top-ups oldest first.

export type CreditStatus = {
  left: number;
  plan: PlanId | null;
  planLeft: number;
  // Null without a subscription: there is no cycle to reset.
  resetsAt: Date | null;
  topUpLeft: number;
  total: number;
  used: number;
};

type CreditTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function cycleFor(userId: string) {
  const subscription = await getSubscription(userId);
  const plan = entitledPlan(subscription.plan, subscription.status);
  const period = billingPeriod(
    subscription.periodStartsAt ?? null,
    subscription.periodEndsAt ?? null
  );
  return { period, plan };
}

async function usedInPeriod(
  userId: string,
  periodStart: Date
): Promise<number> {
  const [row] = await db
    .select({ used: chatCreditPeriod.used })
    .from(chatCreditPeriod)
    .where(
      and(
        eq(chatCreditPeriod.userId, userId),
        eq(chatCreditPeriod.periodStart, periodStart)
      )
    )
    .limit(1);
  return row?.used ?? 0;
}

export async function creditStatus(userId: string): Promise<CreditStatus> {
  const { period, plan } = await cycleFor(userId);
  const total = plan && period ? PLAN_CREDITS[plan] : 0;
  const used = period ? await usedInPeriod(userId, period.periodStart) : 0;
  const planLeft = Math.max(0, total - used);
  const topUpLeft = plan && period ? await topUpBalance(userId) : 0;
  return {
    left: planLeft + topUpLeft,
    plan: plan && period ? plan : null,
    planLeft,
    resetsAt: period?.resetsAt ?? null,
    topUpLeft,
    total,
    used,
  };
}

export type ChatCreditGate =
  | { ok: true }
  | { code: "plan:chat" | "model:chat" | "credits:chat"; ok: false };

export async function checkChatCredits(input: {
  modelId: string;
  userId: string;
  userType: "guest" | "regular";
}): Promise<ChatCreditGate> {
  if (input.userType === "guest") {
    return decideChatAccess({
      creditsLeft: 0,
      modelId: input.modelId,
      plan: null,
      userType: "guest",
    });
  }
  const status = await creditStatus(input.userId);
  return decideChatAccess({
    creditsLeft: status.left,
    modelId: input.modelId,
    plan: status.plan,
    userType: "regular",
  });
}

export type CreditReservation =
  | { ok: true; periodStart: Date; reservationId: string }
  | { code: "plan:chat" | "credits:chat"; ok: false };

export async function reserveCredits(input: {
  credits: number;
  reservationKey?: string;
  userId: string;
}): Promise<CreditReservation> {
  if (!(Number.isInteger(input.credits) && input.credits > 0)) {
    throw new Error(
      `reserveCredits needs a positive whole number, got ${input.credits}`
    );
  }
  const { period, plan } = await cycleFor(input.userId);
  if (!(plan && period)) {
    return { code: "plan:chat", ok: false };
  }
  const reserved = await reserveCreditsForStep({
    credits: input.credits,
    periodStart: period.periodStart,
    reservationKey: input.reservationKey ?? `adhoc:${randomUUID()}`,
    total: PLAN_CREDITS[plan],
    userId: input.userId,
  });
  if (reserved.ok) {
    const { notifyAllowanceAlerts } = await import(
      "@/lib/billing/allowance-alerts"
    );
    try {
      await notifyAllowanceAlerts(input.userId);
    } catch {
      // A notice failure must not undo a successful reservation.
    }
  }
  return reserved;
}

async function reserveCreditsForStep(input: {
  credits: number;
  periodStart: Date;
  reservationKey: string;
  total: number;
  userId: string;
}): Promise<CreditReservation> {
  return await db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`credit:${input.userId}`}))`
    );
    const [existing] = await tx
      .select({
        periodStart: chatCreditReservation.periodStart,
        releasedAt: chatCreditReservation.releasedAt,
      })
      .from(chatCreditReservation)
      .where(eq(chatCreditReservation.stepId, input.reservationKey))
      .limit(1);
    if (existing && !existing.releasedAt) {
      return {
        ok: true,
        periodStart: existing.periodStart,
        reservationId: input.reservationKey,
      };
    }
    await tx
      .insert(chatCreditPeriod)
      .values({
        periodStart: input.periodStart,
        used: 0,
        userId: input.userId,
      })
      .onConflictDoNothing({
        target: [chatCreditPeriod.userId, chatCreditPeriod.periodStart],
      });
    const spent = await spendFromPools(tx, input);
    if (!spent) {
      return { code: "credits:chat", ok: false };
    }
    if (existing?.releasedAt) {
      await tx
        .update(chatCreditReservation)
        .set({
          credits: input.credits,
          periodStart: input.periodStart,
          planCredits: spent.planCredits,
          releasedAt: null,
          topUpCredits: spent.topUpCredits,
        })
        .where(eq(chatCreditReservation.stepId, input.reservationKey));
    } else {
      await tx.insert(chatCreditReservation).values({
        credits: input.credits,
        periodStart: input.periodStart,
        planCredits: spent.planCredits,
        stepId: input.reservationKey,
        topUpCredits: spent.topUpCredits,
        userId: input.userId,
      });
    }
    for (const debit of spent.debits) {
      // biome-ignore lint/performance/noAwaitInLoops: debit rows are written in pack order
      await tx.insert(creditTopUpDebit).values({
        credits: debit.credits,
        reservationStepId: input.reservationKey,
        topUpId: debit.topUpId,
        userId: input.userId,
      });
    }
    return {
      ok: true,
      periodStart: input.periodStart,
      reservationId: input.reservationKey,
    };
  });
}

async function spendFromPools(
  tx: CreditTx,
  input: {
    credits: number;
    periodStart: Date;
    total: number;
    userId: string;
  }
): Promise<{
  debits: { credits: number; topUpId: string }[];
  planCredits: number;
  topUpCredits: number;
} | null> {
  const [period] = await tx
    .select({ used: chatCreditPeriod.used })
    .from(chatCreditPeriod)
    .where(
      and(
        eq(chatCreditPeriod.userId, input.userId),
        eq(chatCreditPeriod.periodStart, input.periodStart)
      )
    )
    .limit(1);
  const planRoom = Math.max(0, input.total - (period?.used ?? 0));
  const planCredits = Math.min(input.credits, planRoom);
  const needTopUp = input.credits - planCredits;
  const debits: { credits: number; topUpId: string }[] = [];
  if (needTopUp > 0) {
    const packs = await tx
      .select()
      .from(creditTopUp)
      .where(
        and(
          eq(creditTopUp.userId, input.userId),
          isNull(creditTopUp.refundedAt),
          sql`${creditTopUp.remainingCredits} > 0`,
          sql`(${creditTopUp.expiresAt} is null or ${creditTopUp.expiresAt} > now())`
        )
      )
      .orderBy(creditTopUp.purchasedAt, creditTopUp.id)
      .for("update");
    let left = needTopUp;
    for (const pack of packs) {
      if (left <= 0) {
        break;
      }
      const take = Math.min(left, pack.remainingCredits);
      if (take <= 0) {
        continue;
      }
      // biome-ignore lint/performance/noAwaitInLoops: packs are spent oldest first
      await tx
        .update(creditTopUp)
        .set({
          remainingCredits: sql`${creditTopUp.remainingCredits} - ${take}`,
        })
        .where(eq(creditTopUp.id, pack.id));
      debits.push({ credits: take, topUpId: pack.id });
      left -= take;
    }
    if (left > 0) {
      for (const debit of debits) {
        // biome-ignore lint/performance/noAwaitInLoops: restore each pack that was drawn
        await tx
          .update(creditTopUp)
          .set({
            remainingCredits: sql`${creditTopUp.remainingCredits} + ${debit.credits}`,
          })
          .where(eq(creditTopUp.id, debit.topUpId));
      }
      return null;
    }
  }
  if (planCredits > 0) {
    await tx
      .update(chatCreditPeriod)
      .set({ used: sql`${chatCreditPeriod.used} + ${planCredits}` })
      .where(
        and(
          eq(chatCreditPeriod.userId, input.userId),
          eq(chatCreditPeriod.periodStart, input.periodStart)
        )
      );
  }
  return {
    debits,
    planCredits,
    topUpCredits: needTopUp,
  };
}

// Charges credits that were not reserved up front. The model already ran, so
// this spends what it can and may pass the plan pool.
export async function chargeCredits(input: {
  credits: number;
  periodStart: Date;
  userId: string;
}): Promise<void> {
  if (!(Number.isInteger(input.credits) && input.credits > 0)) {
    return;
  }
  const { plan } = await cycleFor(input.userId);
  const total = plan ? PLAN_CREDITS[plan] : 0;
  await db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`credit:${input.userId}`}))`
    );
    await tx
      .insert(chatCreditPeriod)
      .values({
        periodStart: input.periodStart,
        used: 0,
        userId: input.userId,
      })
      .onConflictDoNothing({
        target: [chatCreditPeriod.userId, chatCreditPeriod.periodStart],
      });
    const spent = await spendFromPools(tx, {
      credits: input.credits,
      periodStart: input.periodStart,
      total,
      userId: input.userId,
    });
    if (spent) {
      return;
    }
    await tx
      .update(chatCreditPeriod)
      .set({ used: sql`${chatCreditPeriod.used} + ${input.credits}` })
      .where(
        and(
          eq(chatCreditPeriod.userId, input.userId),
          eq(chatCreditPeriod.periodStart, input.periodStart)
        )
      );
  });
}

// Gives back a reservation for a step that did not finish. Never below zero.
export async function releaseCredits(input: {
  credits: number;
  periodStart: Date;
  reservationId?: string;
  userId: string;
}): Promise<void> {
  if (!(Number.isInteger(input.credits) && input.credits > 0)) {
    return;
  }
  await db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`credit:${input.userId}`}))`
    );
    const reservation = input.reservationId
      ? (
          await tx
            .select()
            .from(chatCreditReservation)
            .where(eq(chatCreditReservation.stepId, input.reservationId))
            .limit(1)
        ).at(0)
      : (
          await tx
            .select()
            .from(chatCreditReservation)
            .where(
              and(
                eq(chatCreditReservation.userId, input.userId),
                eq(chatCreditReservation.periodStart, input.periodStart),
                eq(chatCreditReservation.credits, input.credits),
                isNull(chatCreditReservation.releasedAt)
              )
            )
            .limit(1)
        ).at(0);

    const planCredits = reservation
      ? reservation.planCredits ||
        (reservation.topUpCredits === 0 ? reservation.credits : 0)
      : input.credits;
    if (planCredits > 0) {
      await tx
        .update(chatCreditPeriod)
        .set({
          used: sql`greatest(${chatCreditPeriod.used} - ${planCredits}, 0)`,
        })
        .where(
          and(
            eq(chatCreditPeriod.userId, input.userId),
            eq(chatCreditPeriod.periodStart, input.periodStart)
          )
        );
    }
    if (!reservation || reservation.releasedAt) {
      return;
    }
    const debits = await tx
      .select()
      .from(creditTopUpDebit)
      .where(eq(creditTopUpDebit.reservationStepId, reservation.stepId));
    for (const debit of debits) {
      // biome-ignore lint/performance/noAwaitInLoops: restore each pack that was drawn
      await tx
        .update(creditTopUp)
        .set({
          remainingCredits: sql`${creditTopUp.remainingCredits} + ${debit.credits}`,
        })
        .where(
          and(eq(creditTopUp.id, debit.topUpId), isNull(creditTopUp.refundedAt))
        );
    }
    await tx
      .delete(creditTopUpDebit)
      .where(eq(creditTopUpDebit.reservationStepId, reservation.stepId));
    await tx
      .update(chatCreditReservation)
      .set({ releasedAt: new Date() })
      .where(eq(chatCreditReservation.stepId, reservation.stepId));
  });
}

export function stepCreditsFor(modelId: string): number {
  return creditCostFor(modelId) ?? 0;
}
