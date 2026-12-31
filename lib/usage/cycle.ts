import "server-only";

import { entitledPlan } from "@/lib/billing/subscription-events";
import { getSubscription } from "@/lib/billing/subscriptions";
import { type UsageWindow, usageWindow } from "@/lib/usage/window";

// The billing-cycle window for one owner, from the stored Polar period.
export async function usageCycleFor(
  userId: string,
  now: Date = new Date()
): Promise<UsageWindow & { plan: ReturnType<typeof entitledPlan> }> {
  const subscription = await getSubscription(userId);
  const plan = entitledPlan(subscription.plan, subscription.status);
  const window = usageWindow({
    now,
    periodEndsAt: subscription.periodEndsAt ?? null,
    periodStartsAt: subscription.periodStartsAt ?? null,
    plan,
  });
  return { ...window, plan };
}
