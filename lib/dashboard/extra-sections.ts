import "server-only";

import {
  changeLabel,
  formatCount,
  formatMoney,
  percentChange,
} from "@/lib/dashboard/format";
import { previousWindow, rangeStart } from "@/lib/dashboard/range";
import type {
  DashboardMetric,
  DashboardRange,
  DashboardSection,
  DashboardTable,
} from "@/lib/dashboard/types";
import { listMissions } from "@/lib/missions/store";
import { usageBetween } from "@/lib/usage/usage";

// Spend and agent performance for the dashboard. Kept apart from the main builder so the two can
// be read and changed on their own. Every figure is the owner's own; nothing crosses accounts.

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

export async function buildSpendAndPerformance(input: {
  now: Date;
  range: DashboardRange;
  userId: string;
  timeZone?: string;
  wanted: Set<DashboardSection>;
}): Promise<{ metrics: DashboardMetric[]; tables: DashboardTable[] }> {
  const metrics: DashboardMetric[] = [];
  const tables: DashboardTable[] = [];
  const zone = input.timeZone ?? "UTC";
  const start = rangeStart(input.range, input.now, zone);
  const prior = previousWindow(input.range, input.now, zone);

  if (input.wanted.has("spend")) {
    const [current, before] = await Promise.all([
      usageBetween(input.userId, start, input.now),
      usageBetween(input.userId, prior.start, prior.end),
    ]);
    const total = sum(current.map((row) => row.cost));
    const previousTotal = sum(before.map((row) => row.cost));
    const change = percentChange(total, previousTotal);
    metrics.push({
      hint:
        change === null
          ? "Estimated, before billing"
          : `${changeLabel(change)} vs previous period`,
      label: "Spend",
      tone: "warning",
      value: formatMoney(total),
    });
    tables.push({
      columns: ["Usage", "Quantity", "Estimated cost"],
      rows: [...current]
        .sort((a, b) => b.cost - a.cost)
        .slice(0, 8)
        .map((row) => [
          row.kind.replace(/_/g, " "),
          formatCount(row.quantity),
          formatMoney(row.cost),
        ]),
      title: "Spend by usage",
    });
  }

  if (input.wanted.has("performance")) {
    const missions = await listMissions(input.userId);
    const inWindow = missions.filter((mission) => mission.createdAt >= start);
    const completed = inWindow.filter(
      (mission) => mission.status === "completed"
    );
    const failed = inWindow.filter((mission) => mission.status === "failed");
    const stalled = failed.filter((mission) =>
      mission.lastError?.includes("no progress")
    );
    const finished = completed.length + failed.length;
    const rate =
      finished === 0 ? null : Math.round((completed.length / finished) * 100);
    const averageCycles =
      completed.length === 0
        ? null
        : Math.round(
            (sum(completed.map((mission) => mission.cycles)) /
              completed.length) *
              10
          ) / 10;
    metrics.push(
      {
        hint:
          finished === 0
            ? "No missions finished yet"
            : `${completed.length} of ${finished} finished`,
        label: "Success rate",
        tone: rate === null ? "neutral" : rate >= 80 ? "success" : "warning",
        value: rate === null ? "—" : `${rate}%`,
      },
      {
        hint: "Stopped making progress",
        label: "Stalled",
        tone: stalled.length > 0 ? "danger" : "neutral",
        value: formatCount(stalled.length),
      },
      {
        hint: "Of completed missions",
        label: "Average cycles",
        tone: "info",
        value: averageCycles === null ? "—" : String(averageCycles),
      }
    );
  }

  return { metrics, tables };
}
