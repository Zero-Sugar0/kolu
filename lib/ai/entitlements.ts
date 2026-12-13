import type { UserType } from "@/app/(auth)/auth";
import type { PlanId } from "@/lib/billing/allowances";

// Messages an owner may send in one hour. Guests get a small allowance. A regular owner
// gets their plan's limit. With no active plan (lapsed or never subscribed), Starter's limit applies.
const GUEST_MESSAGES_PER_HOUR = 10;

export const PLAN_MESSAGES_PER_HOUR: Record<PlanId, number> = {
  business: 400,
  growth: 150,
  starter: 50,
};

export function maxMessagesPerHour(
  userType: UserType,
  plan: PlanId | null
): number {
  if (userType === "guest") {
    return GUEST_MESSAGES_PER_HOUR;
  }
  return PLAN_MESSAGES_PER_HOUR[plan ?? "starter"];
}
