import "server-only";

import {
  includedAppCalls,
  includedAutomations,
  includedCallMinutes,
  includedMeetingHours,
} from "@/lib/billing/allowances";
import { creditStatus } from "@/lib/billing/credits";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { browserMinutesFor } from "@/lib/browser/allowance";
import { notifyOwnerNow } from "@/lib/owner/notify";
import { usageCycleFor } from "@/lib/usage/cycle";
import { CATALOG_CREDIT_USD } from "@/lib/usage/rates";
import { monthlyUsage } from "@/lib/usage/usage";

export type AllowanceAlert = {
  allowance: string;
  label: string;
  threshold: 80 | 100;
  used: number;
  limit: number;
};

function crossed(used: number, limit: number): Array<80 | 100> {
  if (!(limit > 0)) {
    return [];
  }
  const share = used / limit;
  const hits: Array<80 | 100> = [];
  if (share >= 0.8) {
    hits.push(80);
  }
  if (share >= 1) {
    hits.push(100);
  }
  return hits;
}

export async function allowanceAlerts(
  userId: string
): Promise<AllowanceAlert[]> {
  const plan = await entitledPlanFor(userId);
  if (!plan) {
    return [];
  }
  const [rows, credits] = await Promise.all([
    monthlyUsage(userId),
    creditStatus(userId),
  ]);
  const qty = (kind: (typeof rows)[number]["kind"]) =>
    rows.find((row) => row.kind === kind)?.quantity ?? 0;
  const catalogUsed =
    rows.find((row) => row.kind === "catalog_call")?.estimatedCostUsd ?? 0;
  const items = [
    {
      allowance: "chat",
      label: "chat credits",
      limit: credits.total,
      used: credits.used,
    },
    {
      allowance: "calls",
      label: "call minutes",
      limit: includedCallMinutes(plan),
      used: qty("voice_minute") + qty("call_overage"),
    },
    {
      allowance: "meetings",
      label: "meeting hours",
      limit: includedMeetingHours(plan),
      used: qty("meeting_hour"),
    },
    {
      allowance: "browser",
      label: "browser hours",
      limit: browserMinutesFor(plan),
      used: qty("browser_minute") + qty("browser_overage"),
    },
    {
      allowance: "catalog",
      label: "catalog credit",
      limit: CATALOG_CREDIT_USD[plan],
      used: catalogUsed,
    },
    {
      allowance: "apps",
      label: "app calls",
      limit: includedAppCalls(plan),
      used: qty("app_call"),
    },
    {
      allowance: "automations",
      label: "automations",
      limit: includedAutomations(plan),
      used: qty("automation"),
    },
  ];
  const alerts: AllowanceAlert[] = [];
  for (const item of items) {
    for (const threshold of crossed(item.used, item.limit)) {
      alerts.push({
        allowance: item.allowance,
        label: item.label,
        limit: item.limit,
        threshold,
        used: item.used,
      });
    }
  }
  return alerts;
}

export async function notifyAllowanceAlerts(userId: string): Promise<void> {
  const cycle = await usageCycleFor(userId);
  const alerts = await allowanceAlerts(userId);
  for (const alert of alerts) {
    const dedupeKey = `allowance:${alert.allowance}:${cycle.start.toISOString()}:${alert.threshold}`;
    const share =
      alert.limit > 0
        ? Math.min(100, Math.round((alert.used / alert.limit) * 100))
        : alert.threshold;
    const status = alert.threshold === 100 ? "are used up" : `are at ${share}%`;
    try {
      // biome-ignore lint/performance/noAwaitInLoops: each alert is claimed once
      await notifyOwnerNow({
        dedupeKey,
        text: `${alert.label} ${status} this cycle (${Math.round(alert.used).toLocaleString("en-US")} of ${Math.round(alert.limit).toLocaleString("en-US")}). See Usage.`,
        userId,
      });
    } catch (error) {
      console.warn(
        "[billing] could not send an allowance alert",
        error instanceof Error ? error.name : "UnknownError"
      );
    }
  }
}
