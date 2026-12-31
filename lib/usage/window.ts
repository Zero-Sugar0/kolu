import type { PlanId } from "@/lib/billing/plans";

export type UsageWindow = {
  resetsAt: Date;
  start: Date;
};

function utcMonthStart(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

function utcMonthEnd(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
}

// One window for every allowance and overage meter. An active subscription uses
// Polar's current period. With no subscription, or no period start, the window
// is the UTC calendar month.
export function usageWindow(input: {
  now?: Date;
  periodEndsAt: Date | null;
  periodStartsAt: Date | null;
  plan: PlanId | null;
}): UsageWindow {
  const now = input.now ?? new Date();
  if (input.plan && input.periodStartsAt) {
    return {
      resetsAt: input.periodEndsAt ?? utcMonthEnd(now),
      start: input.periodStartsAt,
    };
  }
  return {
    resetsAt: utcMonthEnd(now),
    start: utcMonthStart(now),
  };
}

// Where the usage window starts. Kept for callers that only need the start.
export function usageWindowStart(input: {
  monthStart: Date;
  periodStartsAt: Date | null;
  plan: PlanId | null;
}): Date {
  if (input.plan && input.periodStartsAt) {
    return input.periodStartsAt;
  }
  return input.monthStart;
}
