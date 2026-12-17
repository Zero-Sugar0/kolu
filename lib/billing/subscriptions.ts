import "server-only";
import { and, eq, isNull, lt, or } from "drizzle-orm";
import type { PlanId } from "@/lib/billing/plans";
import {
  entitledPlan,
  isSubscriptionEvent,
  planForProductId,
  type SubscriptionEvent,
} from "@/lib/billing/subscription-events";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";

// Writes a subscription event onto the owner it belongs to. Polar can deliver
// events out of order or more than once, so an event only applies when it is
// newer than the last one applied.
export async function applySubscriptionEvent(
  event: SubscriptionEvent,
  env: Record<string, string | undefined> = process.env
): Promise<"applied" | "ignored"> {
  if (!isSubscriptionEvent(event.type)) {
    return "ignored";
  }

  const ownerId = event.data.customer?.external_id;
  const plan = planForProductId(event.data.product_id, env);
  if (!(ownerId && plan)) {
    return "ignored";
  }

  const result = await db
    .update(user)
    .set({
      polarSubscriptionId: event.data.id,
      subscriptionCancelAtPeriodEnd: event.data.cancel_at_period_end ?? false,
      subscriptionEventAt: event.timestamp,
      subscriptionPeriodEndsAt: parseOptionalDate(
        event.data.current_period_end
      ),
      subscriptionPeriodStartsAt: parseOptionalDate(
        event.data.current_period_start
      ),
      subscriptionPlan: plan,
      subscriptionStatus: event.data.status,
      subscriptionTrialEndsAt: parseOptionalDate(event.data.trial_end),
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(user.id, ownerId),
        or(
          isNull(user.subscriptionEventAt),
          lt(user.subscriptionEventAt, event.timestamp)
        )
      )
    )
    .returning({ id: user.id });

  return result.length > 0 ? "applied" : "ignored";
}

function parseOptionalDate(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

// The owner's stored subscription, for the billing tab.
export async function getSubscription(userId: string) {
  const [row] = await db
    .select({
      cancelAtPeriodEnd: user.subscriptionCancelAtPeriodEnd,
      periodEndsAt: user.subscriptionPeriodEndsAt,
      periodStartsAt: user.subscriptionPeriodStartsAt,
      plan: user.subscriptionPlan,
      status: user.subscriptionStatus,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return (
    row ?? {
      cancelAtPeriodEnd: false,
      periodEndsAt: null,
      periodStartsAt: null,
      plan: null,
      status: null,
    }
  );
}

// The plan the owner is entitled to right now, or null without an active subscription.
export async function entitledPlanFor(userId: string): Promise<PlanId | null> {
  const row = await getSubscription(userId);
  return entitledPlan(row.plan, row.status);
}
