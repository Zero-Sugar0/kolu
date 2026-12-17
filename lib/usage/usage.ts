import "server-only";

import { and, eq, gte, lt, sql } from "drizzle-orm";
import { includedMeetingHours, splitIncluded } from "@/lib/billing/allowances";
import { reportOverageMinutes } from "@/lib/billing/overage";
import type { PlanId } from "@/lib/billing/plans";
import { entitledPlan } from "@/lib/billing/subscription-events";
import { entitledPlanFor, getSubscription } from "@/lib/billing/subscriptions";
import { db } from "@/lib/db/queries";
import { usageEvent } from "@/lib/db/schema";
import {
  estimatedCostUsd,
  USAGE_KINDS,
  type UsageKind,
} from "@/lib/usage/rates";
import { usageWindowStart } from "@/lib/usage/window";

// Records usage without ever failing the action that caused it. A lost row only
// understates usage, so it is logged rather than thrown.
export async function recordUsage(input: {
  costUsd?: number;
  kind: UsageKind;
  quantity: number;
  userId: string;
}) {
  if (!(Number.isFinite(input.quantity) && input.quantity > 0)) {
    return;
  }
  try {
    await db.insert(usageEvent).values({
      costUsd: input.costUsd ?? estimatedCostUsd(input.kind, input.quantity),
      kind: input.kind,
      quantity: input.quantity,
      userId: input.userId,
    });
  } catch (error) {
    console.warn("[usage] could not record usage", input.kind, error);
  }
}

export type UsageSummaryRow = {
  estimatedCostUsd: number;
  kind: UsageKind;
  quantity: number;
};

// Usage since the start of the current month (UTC), or since the current
// subscription began if that is later, one row per kind. Included amounts and
// the estimate use this window, so usage from before a subscription does not
// count against the plan.
export async function monthlyUsage(
  userId: string,
  now: Date = new Date()
): Promise<UsageSummaryRow[]> {
  const monthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
  );
  const subscription = await getSubscription(userId);
  const since = usageWindowStart({
    monthStart,
    periodStartsAt: subscription.periodStartsAt ?? null,
    plan: entitledPlan(subscription.plan, subscription.status),
  });
  const rows = await db
    .select({
      cost: sql<number>`coalesce(sum(${usageEvent.costUsd}), 0)::float`,
      kind: usageEvent.kind,
      quantity: sql<number>`coalesce(sum(${usageEvent.quantity}), 0)::float`,
    })
    .from(usageEvent)
    .where(and(eq(usageEvent.userId, userId), gte(usageEvent.createdAt, since)))
    .groupBy(usageEvent.kind);
  return summaryRows(rows);
}

function summaryRows(
  rows: { cost: number; kind: string; quantity: number }[]
): UsageSummaryRow[] {
  const byKind = new Map(rows.map((row) => [row.kind, row]));
  return USAGE_KINDS.map((kind) => {
    const row = byKind.get(kind);
    return {
      estimatedCostUsd: Number(row?.cost ?? 0),
      kind,
      quantity: Number(row?.quantity ?? 0),
    };
  });
}

export const MONTHS_PER_PAGE = 6;

export type MonthlyBill = {
  month: string;
  rows: UsageSummaryRow[];
  totalUsd: number;
};

// Every month with usage, newest first, one entry per month. The page slices it.
export async function usageByMonth(userId: string): Promise<MonthlyBill[]> {
  // Group by the month expression itself. Grouping by a column position fails
  // because that column is an aggregate.
  const monthExpr = sql<string>`to_char(date_trunc('month', ${usageEvent.createdAt}), 'YYYY-MM')`;
  const rows = await db
    .select({
      cost: sql<number>`coalesce(sum(${usageEvent.costUsd}), 0)::float`,
      kind: usageEvent.kind,
      month: monthExpr,
      quantity: sql<number>`coalesce(sum(${usageEvent.quantity}), 0)::float`,
    })
    .from(usageEvent)
    .where(eq(usageEvent.userId, userId))
    .groupBy(monthExpr, usageEvent.kind)
    .orderBy(sql`${monthExpr} desc`);
  const months = new Map<string, typeof rows>();
  for (const row of rows) {
    months.set(row.month, [...(months.get(row.month) ?? []), row]);
  }
  return [...months.entries()].map(([month, monthRows]) => {
    const summary = summaryRows(monthRows);
    return {
      month,
      rows: summary,
      totalUsd: summary.reduce((sum, row) => sum + row.estimatedCostUsd, 0),
    };
  });
}

// Records hours Yed spent in a meeting. The caller has already turned the
// joined-to-ended time into hours, rounded up to the next minute. Hours past
// the plan's included meeting hours are also sent to Polar as minutes.
export async function recordMeetingUsage(input: {
  hours: number;
  userId: string;
}) {
  let plan: PlanId | null = null;
  let overageHours = 0;
  try {
    plan = await entitledPlanFor(input.userId);
    const usedHours =
      (await monthlyUsage(input.userId)).find(
        (row) => row.kind === "meeting_hour"
      )?.quantity ?? 0;
    overageHours = splitIncluded(
      usedHours,
      input.hours,
      includedMeetingHours(plan)
    ).overage;
  } catch (error) {
    console.warn("[usage] could not split meeting hours", error);
  }

  await recordUsage({
    kind: "meeting_hour",
    quantity: input.hours,
    userId: input.userId,
  });

  await reportOverageMinutes({
    meter: "meeting",
    minutes: Math.round(overageHours * 60),
    plan,
    userId: input.userId,
  });
}

// Usage between two moments (start inclusive, end exclusive), one row per kind. The dashboard uses
// it for spend over a period and over the period before it.
export async function usageBetween(
  userId: string,
  start: Date,
  end: Date
): Promise<{ cost: number; kind: UsageKind; quantity: number }[]> {
  const rows = await db
    .select({
      cost: sql<number>`coalesce(sum(${usageEvent.costUsd}), 0)::float`,
      kind: usageEvent.kind,
      quantity: sql<number>`coalesce(sum(${usageEvent.quantity}), 0)::float`,
    })
    .from(usageEvent)
    .where(
      and(
        eq(usageEvent.userId, userId),
        gte(usageEvent.createdAt, start),
        lt(usageEvent.createdAt, end)
      )
    )
    .groupBy(usageEvent.kind);
  return rows.map((row) => ({ ...row, kind: row.kind as UsageKind }));
}
