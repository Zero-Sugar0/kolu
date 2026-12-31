import "server-only";

import { allowanceAlerts } from "@/lib/billing/allowance-alerts";
import {
  includedAppCalls,
  includedAutomations,
  includedCallMinutes,
  includedMeetingHours,
} from "@/lib/billing/allowances";
import { overageSpendCapCents } from "@/lib/billing/cap";
import { creditStatus } from "@/lib/billing/credits";
import { overageLines, overageTotalUsd } from "@/lib/billing/overage-spend";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { configuredTopUpPacks } from "@/lib/billing/topup-packs";
import { browserMinutesFor } from "@/lib/browser/allowance";
import { getUserTimeZone } from "@/lib/business/store";
import { usageCycleFor } from "@/lib/usage/cycle";
import { projectedUsageLine } from "@/lib/usage/projection";
import { CATALOG_CREDIT_USD } from "@/lib/usage/rates";
import { monthlyUsage } from "@/lib/usage/usage";

export type AllowanceBar = {
  id: string;
  included: number;
  label: string;
  resetsAt: Date;
  unit: string;
  used: number;
};

export async function usageDashboard(userId: string, now = new Date()) {
  const [plan, cycle, rows, credits, alerts, capCents, timeZone] =
    await Promise.all([
      entitledPlanFor(userId),
      usageCycleFor(userId, now),
      monthlyUsage(userId, now),
      creditStatus(userId),
      allowanceAlerts(userId),
      overageSpendCapCents(userId),
      getUserTimeZone(userId),
    ]);
  const qty = (kind: (typeof rows)[number]["kind"]) =>
    rows.find((row) => row.kind === kind)?.quantity ?? 0;
  const catalogUsed =
    rows.find((row) => row.kind === "catalog_call")?.estimatedCostUsd ?? 0;
  const bars: AllowanceBar[] = plan
    ? [
        {
          id: "chat",
          included: credits.total,
          label: "Chat credits",
          resetsAt: credits.resetsAt ?? cycle.resetsAt,
          unit: "credits",
          used: credits.used,
        },
        {
          id: "calls",
          included: includedCallMinutes(plan),
          label: "Call minutes",
          resetsAt: cycle.resetsAt,
          unit: "minutes",
          used: qty("voice_minute") + qty("call_overage"),
        },
        {
          id: "meetings",
          included: includedMeetingHours(plan),
          label: "Meeting hours",
          resetsAt: cycle.resetsAt,
          unit: "hours",
          used: qty("meeting_hour"),
        },
        {
          id: "browser",
          included: browserMinutesFor(plan) / 60,
          label: "Browser hours",
          resetsAt: cycle.resetsAt,
          unit: "hours",
          used: (qty("browser_minute") + qty("browser_overage")) / 60,
        },
        {
          id: "catalog",
          included: CATALOG_CREDIT_USD[plan],
          label: "Catalog credit",
          resetsAt: cycle.resetsAt,
          unit: "USD",
          used: catalogUsed,
        },
        {
          id: "apps",
          included: includedAppCalls(plan),
          label: "App calls",
          resetsAt: cycle.resetsAt,
          unit: "calls",
          used: qty("app_call"),
        },
        {
          id: "automations",
          included: includedAutomations(plan),
          label: "Automations",
          resetsAt: cycle.resetsAt,
          unit: "runs",
          used: qty("automation"),
        },
      ]
    : [];
  const lines = overageLines(rows, plan);
  const projections = bars.flatMap((bar) => {
    const text = projectedUsageLine({
      id: bar.id,
      included: bar.included,
      now,
      resetsAt: bar.resetsAt,
      start: cycle.start,
      unit: bar.unit,
      used: bar.used,
    });
    return text ? [{ id: bar.id, text }] : [];
  });
  return {
    alerts,
    bars,
    capCents,
    credits,
    cycle,
    lines,
    overageTotalUsd: overageTotalUsd(lines),
    packs: configuredTopUpPacks().map((pack) => ({
      credits: pack.credits,
      id: pack.id,
    })),
    plan,
    projections,
    timeZone,
  };
}
