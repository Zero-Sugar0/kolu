// Pure rules for the owner page. No database or server imports, so they can be
// unit tested directly.

import { PLANS, type PlanId } from "@/lib/billing/plans";
import { entitledPlan } from "@/lib/billing/subscription-events";

export const PLAN_PRICE_USD: Record<PlanId, number> = Object.fromEntries(
  PLANS.map((p) => [p.id, p.priceUsd])
) as Record<PlanId, number>;

export type SubscriptionRow = { plan: string | null; status: string | null };

// Counts paying owners per plan and the monthly recurring revenue they bring.
export function revenueFromSubscriptions(rows: SubscriptionRow[]) {
  const counts: Record<PlanId, number> = { business: 0, growth: 0, starter: 0 };
  for (const row of rows) {
    const plan = entitledPlan(row.plan, row.status);
    if (plan) {
      counts[plan] += 1;
    }
  }
  const mrrUsd = (Object.keys(counts) as PlanId[]).reduce(
    (sum, id) => sum + counts[id] * PLAN_PRICE_USD[id],
    0
  );
  const paying = counts.starter + counts.growth + counts.business;
  return { counts, mrrUsd, paying };
}

// Whole-number percentage. Returns 0 when there is nothing to divide by.
export function percent(part: number, whole: number): number {
  if (whole <= 0) {
    return 0;
  }
  return Math.round((part / whole) * 100);
}

// Shows enough of an address to recognise it, never the whole thing.
// s***@gmail.com
export function maskEmail(email: string | null | undefined): string {
  if (!email) {
    return "unknown";
  }
  const at = email.indexOf("@");
  if (at <= 0) {
    return "hidden";
  }
  const name = email.slice(0, at);
  const domain = email.slice(at + 1);
  return `${name.charAt(0)}***@${domain}`;
}

export type DayPoint = { day: string; value: number };

// One point per day for the last `days` days, ending on `now`, with missing days as 0.
export function fillDays(
  rows: { day: string; value: number }[],
  now: Date,
  days: number
): DayPoint[] {
  const byDay = new Map(rows.map((r) => [r.day, r.value]));
  const out: DayPoint[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    out.push({ day: key, value: byDay.get(key) ?? 0 });
  }
  return out;
}

export type FeedItem = {
  kind: "signup" | "call" | "failure";
  at: Date;
  who: string;
  detail: string;
};

// Newest first, capped at `limit`.
export function mergeFeed(items: FeedItem[], limit: number): FeedItem[] {
  return [...items]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, limit);
}

export type Alert = {
  id: string;
  level: "critical" | "warning" | "info";
  title: string;
  count: number;
  hint: string;
};

export type AlertInputs = {
  failures24h: number;
  failedCalls24h: number;
  pastDue: number;
  cancelling: number;
  deletionRequested: number;
  unverifiedOver3Days: number;
};

// Only alerts with a count above zero are shown, most urgent first.
export function buildAlerts(input: AlertInputs): Alert[] {
  const candidates: Alert[] = [
    {
      count: input.pastDue,
      hint: "Payment failed. Owners may lose access soon.",
      id: "past_due",
      level: "critical",
      title: "Failed payments",
    },
    {
      count: input.failures24h,
      hint: "Background jobs that failed in the last 24 hours. See the feed.",
      id: "failures",
      level: "critical",
      title: "Background failures (24h)",
    },
    {
      count: input.failedCalls24h,
      hint: "Calls that ended in a failure in the last 24 hours.",
      id: "failed_calls",
      level: "warning",
      title: "Failed calls (24h)",
    },
    {
      count: input.cancelling,
      hint: "Owners who will stop at the end of their billing period.",
      id: "cancelling",
      level: "warning",
      title: "Cancelling at period end",
    },
    {
      count: input.unverifiedOver3Days,
      hint: "Signed up more than 3 days ago and never confirmed their email.",
      id: "unverified",
      level: "info",
      title: "Unconfirmed sign-ups",
    },
    {
      count: input.deletionRequested,
      hint: "Account deletion waiting for the purge.",
      id: "deletion",
      level: "info",
      title: "Deletion requests",
    },
  ];
  const rank = { critical: 0, info: 2, warning: 1 } as const;
  return candidates
    .filter((a) => a.count > 0)
    .sort((a, b) => rank[a.level] - rank[b.level]);
}

// Cohort cells: share of a signup week still active 1, 2 and 3 weeks later.
// A cell is null when that window has not finished yet.
export function cohortCell(
  active: number,
  size: number,
  weekStart: Date,
  weeksAfter: number,
  now: Date
): number | null {
  const windowEnd = weekStart.getTime() + (weeksAfter + 1) * 7 * 86_400_000;
  if (windowEnd > now.getTime()) {
    return null;
  }
  return percent(active, size);
}
