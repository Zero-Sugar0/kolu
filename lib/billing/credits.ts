import "server-only";

import { and, eq, sql } from "drizzle-orm";
import { decideChatAccess } from "@/lib/billing/access-rules";
import {
  billingPeriod,
  creditCostFor,
  PLAN_CREDITS,
} from "@/lib/billing/credit-rules";
import type { PlanId } from "@/lib/billing/plans";
import { entitledPlan } from "@/lib/billing/subscription-events";
import { getSubscription } from "@/lib/billing/subscriptions";
import { db } from "@/lib/db/queries";
import { chatCreditPeriod } from "@/lib/db/schema";

// Credits are kept in one counter row per user per billing cycle. A reservation adds to
// the counter only while it stays within the plan's total, in one statement, so two
// concurrent steps cannot both spend the last credits.

export type CreditStatus = {
  left: number;
  plan: PlanId | null;
  // Null without a subscription: there is no cycle to reset.
  resetsAt: Date | null;
  total: number;
  used: number;
};

// The owner's cycle and plan right now. The period is null without a billing cycle.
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
  return {
    left: Math.max(0, total - used),
    plan: plan && period ? plan : null,
    resetsAt: period?.resetsAt ?? null,
    total,
    used,
  };
}

export type ChatCreditGate =
  | { ok: true }
  | { code: "plan:chat" | "model:chat" | "credits:chat"; ok: false };

// A pre-check for the reply the person is about to get. It does not spend anything:
// reserveCredits does that, atomically, before each model step.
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
  | { ok: true; periodStart: Date }
  | { code: "plan:chat" | "credits:chat"; ok: false };

// Spends credits from the current cycle, but only if the cycle has them. One statement
// does the check and the add, so concurrent reservations cannot overspend. Without an
// active plan and cycle there is nothing to spend from, so the reservation is refused.
export async function reserveCredits(input: {
  credits: number;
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
  const total = PLAN_CREDITS[plan];
  // A cycle row is created at zero. Creating it again is a no-op.
  await db
    .insert(chatCreditPeriod)
    .values({
      periodStart: period.periodStart,
      used: 0,
      userId: input.userId,
    })
    .onConflictDoNothing({
      target: [chatCreditPeriod.userId, chatCreditPeriod.periodStart],
    });
  const reserved = await db
    .update(chatCreditPeriod)
    .set({ used: sql`${chatCreditPeriod.used} + ${input.credits}` })
    .where(
      and(
        eq(chatCreditPeriod.userId, input.userId),
        eq(chatCreditPeriod.periodStart, period.periodStart),
        sql`${chatCreditPeriod.used} + ${input.credits} <= ${total}`
      )
    )
    .returning({ used: chatCreditPeriod.used });
  if (reserved.length === 0) {
    return { code: "credits:chat", ok: false };
  }
  return { ok: true, periodStart: period.periodStart };
}

// Charges the part of a cycle that was not reserved up front. The model already ran, so
// this is not refused; a cycle can therefore go slightly past the pool.
export async function chargeCredits(input: {
  credits: number;
  periodStart: Date;
  userId: string;
}): Promise<void> {
  if (!(Number.isInteger(input.credits) && input.credits > 0)) {
    return;
  }
  await db
    .update(chatCreditPeriod)
    .set({ used: sql`${chatCreditPeriod.used} + ${input.credits}` })
    .where(
      and(
        eq(chatCreditPeriod.userId, input.userId),
        eq(chatCreditPeriod.periodStart, input.periodStart)
      )
    );
}

// Gives back a reservation for a step that did not finish. Never below zero.
export async function releaseCredits(input: {
  credits: number;
  periodStart: Date;
  userId: string;
}): Promise<void> {
  if (!(Number.isInteger(input.credits) && input.credits > 0)) {
    return;
  }
  await db
    .update(chatCreditPeriod)
    .set({
      used: sql`greatest(${chatCreditPeriod.used} - ${input.credits}, 0)`,
    })
    .where(
      and(
        eq(chatCreditPeriod.userId, input.userId),
        eq(chatCreditPeriod.periodStart, input.periodStart)
      )
    );
}

// Credits for one model step. Zero for a model that has no tier.
export function stepCreditsFor(modelId: string): number {
  return creditCostFor(modelId) ?? 0;
}
