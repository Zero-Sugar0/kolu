import "server-only";
import { and, eq, isNull, lt, or } from "drizzle-orm";
import {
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
      subscriptionEventAt: event.timestamp,
      subscriptionPlan: plan,
      subscriptionStatus: event.data.status,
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

// The owner's stored subscription, for the billing tab.
export async function getSubscription(userId: string) {
  const [row] = await db
    .select({
      plan: user.subscriptionPlan,
      status: user.subscriptionStatus,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return row ?? { plan: null, status: null };
}
