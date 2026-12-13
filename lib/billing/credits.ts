import "server-only";

import { and, eq, sql } from "drizzle-orm";
import {
  billingPeriod,
  creditCostFor,
  modelAllowedOnPlan,
  PLAN_CREDITS,
} from "@/lib/billing/credit-rules";
import type { PlanId } from "@/lib/billing/plans";
import { entitledPlan } from "@/lib/billing/subscription-events";
import { getSubscription } from "@/lib/billing/subscriptions";
import { db } from "@/lib/db/queries";
import { chatCreditPeriod } from "@/lib/db/schema";

// Credits are kept in one counter row per user per billing cycle. Charges add to the
// counter in place, so the table does not grow with each step.

export type CreditStatus = {
  left: number;
  plan: PlanId | null;
  // Null without a subscription: there is no cycle to reset.
  resetsAt: Date | null;
  total: number;
  used: number;
};

// The owner's cycle and plan right now. Null when there is no active subscription.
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

// Checked before a chat turn starts, and before each model step of a durable turn.
export async function checkChatCredits(input: {
  modelId: string;
  userId: string;
}): Promise<ChatCreditGate> {
  const status = await creditStatus(input.userId);
  if (!status.plan) {
    return { code: "plan:chat", ok: false };
  }
  const cost = creditCostFor(input.modelId);
  if (cost === null || !modelAllowedOnPlan(input.modelId, status.plan)) {
    return { code: "model:chat", ok: false };
  }
  if (status.left < cost) {
    return { code: "credits:chat", ok: false };
  }
  return { ok: true };
}

// Adds credits to the owner's current cycle. One upsert per charge. A charge with no
// cycle is refused and logged, not recorded against a made-up period.
export async function spendCredits(input: {
  credits: number;
  userId: string;
}): Promise<void> {
  if (!(Number.isFinite(input.credits) && input.credits > 0)) {
    return;
  }
  const { period } = await cycleFor(input.userId);
  if (!period) {
    console.warn("[credits] charge with no billing cycle; not recorded", {
      credits: input.credits,
      userId: input.userId,
    });
    return;
  }
  await db
    .insert(chatCreditPeriod)
    .values({
      periodStart: period.periodStart,
      used: input.credits,
      userId: input.userId,
    })
    .onConflictDoUpdate({
      set: { used: sql`${chatCreditPeriod.used} + ${input.credits}` },
      target: [chatCreditPeriod.userId, chatCreditPeriod.periodStart],
    });
}
