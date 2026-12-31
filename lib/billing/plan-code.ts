import type { PlanId } from "@/lib/billing/plans";

export function planCode(plan: PlanId): number {
  if (plan === "growth") {
    return 2;
  }
  if (plan === "business") {
    return 3;
  }
  return 1;
}

export function planFromCode(code: number): PlanId | null {
  if (code === 2) {
    return "growth";
  }
  if (code === 3) {
    return "business";
  }
  if (code === 1) {
    return "starter";
  }
  return null;
}
