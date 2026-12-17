import type { PlanId } from "@/lib/billing/plans";

// Where the "this month" usage window starts. Usage from before an active
// subscription began is not part of its included amounts, so the window starts
// at the subscription's current period start when that is later than the start
// of the month. Without an active plan, or without a period start, it is the
// start of the month.
export function usageWindowStart(input: {
  monthStart: Date;
  periodStartsAt: Date | null;
  plan: PlanId | null;
}): Date {
  if (!(input.plan && input.periodStartsAt)) {
    return input.monthStart;
  }
  return input.periodStartsAt > input.monthStart
    ? input.periodStartsAt
    : input.monthStart;
}
