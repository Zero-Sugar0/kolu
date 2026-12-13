import type { UserType } from "@/app/(auth)/auth";
import { GUEST_MESSAGES_PER_HOUR } from "@/lib/billing/access-rules";
import type { PlanId } from "@/lib/billing/allowances";

// Messages an owner may send in one hour, by plan. Guests get GUEST_MESSAGES_PER_HOUR.
// An owner with no active plan gets no chat at all (decideChatAccess refuses it), so the
// Starter figure below is only a limit for the hourly check, never a way in.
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
