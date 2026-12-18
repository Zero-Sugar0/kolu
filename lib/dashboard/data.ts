import "server-only";

import { and, eq, gte } from "drizzle-orm";
import { loadAutopilotStatuses } from "@/lib/autopilot/store";
import {
  getUserTimeZone,
  listTasks,
  openTaskCounts,
} from "@/lib/business/store";
import { callActivity, messageActivity } from "@/lib/dashboard/aggregate";
import {
  addGrids,
  emptyGrid,
  previousNow,
  WEEKDAYS,
} from "@/lib/dashboard/analysis";
import { collectAttention } from "@/lib/dashboard/attention";
import { buildSpendAndPerformance } from "@/lib/dashboard/extra-sections";
import { bucketLabels, rangeStart } from "@/lib/dashboard/range";
import {
  DASHBOARD_SECTIONS,
  type DashboardBlock,
  type DashboardData,
  type DashboardRange,
  type DashboardSection,
} from "@/lib/dashboard/types";
import { localDay, zoneOrUtc } from "@/lib/dashboard/zone";
import { db } from "@/lib/db/queries";
import { interactionFollowup } from "@/lib/db/schema";
import { type FollowupPlan, planSteps } from "@/lib/followups/plan";
import { listMissions, listPendingApprovals } from "@/lib/missions/store";

const TABLE_ROWS = 8;

// The points of a series: one per bucket of the period, with the database's count for it (zero if none).
function pointsFor(
  range: DashboardRange,
  now: Date,
  zone: string,
  counts: Map<string, number>
): { label: string; value: number }[] {
  return bucketLabels(range, now, zone).map((bucket) => ({
    label: bucket.label,
    value: counts.get(bucket.key) ?? 0,
  }));
}

// Outcome labels and tones for a call's final status.
const OUTCOME: Record<
  string,
  { label: string; tone: "success" | "warning" | "neutral" | "danger" }
> = {
  busy: { label: "Busy", tone: "neutral" },
  completed: { label: "Answered", tone: "success" },
  failed: { label: "Failed", tone: "danger" },
  no_answer: { label: "No answer", tone: "warning" },
};

const PRIORITY_TONE = {
  high: "warning",
  low: "neutral",
  medium: "primary",
  urgent: "danger",
} as const;

function formatMinutes(seconds: number): string {
  return `${(seconds / 60).toFixed(seconds >= 600 ? 0 : 1)} min`;
}

// Builds the dashboard from the owner's own records. Only the sections asked for are read.
// The agent adds anything else it fetched (for example from a connected CRM) through the tool.
export async function buildDashboard(input: {
  now?: Date;
  range: DashboardRange;
  sections: DashboardSection[];
  timeZone?: string | null;
  userId: string;
}): Promise<DashboardData> {
  const now = input.now ?? new Date();
  // Days and hours are the owner's own: the profile's time zone, or UTC when none is set.
  const zone = zoneOrUtc(
    input.timeZone ?? (await getUserTimeZone(input.userId))
  );
  const start = rangeStart(input.range, now, zone);
  const wanted = new Set(
    input.sections.length > 0 ? input.sections : DASHBOARD_SECTIONS
  );
  const metrics: DashboardData["metrics"] = [];
  const series: DashboardData["series"] = [];
  const tables: DashboardData["tables"] = [];
  const blocks: DashboardBlock[] = [];

  // The previous period, the same length as the current one, for the trend lines.
  const prevNow = previousNow(input.range, now, zone);
  const prevStart = rangeStart(input.range, prevNow, zone);

  // Busy hours: calls and messages together, counted by weekday and hour in the owner's zone.
  let busy = emptyGrid();

  if (wanted.has("calls")) {
    const calls = await callActivity({
      period: { start },
      range: input.range,
      userId: input.userId,
      zone,
    });
    const previous = await callActivity({
      period: { end: start, start: prevStart },
      range: input.range,
      userId: input.userId,
      zone,
    });
    metrics.push(
      { label: "Calls", value: String(calls.total) },
      { label: "Talk time", value: formatMinutes(calls.seconds) },
      {
        hint: "Placed by Yed",
        label: "Outbound",
        value: String(calls.outbound),
      }
    );
    const callPoints = pointsFor(input.range, now, zone, calls.buckets);
    series.push({
      label: "Calls",
      points: callPoints,
      title: "Calls over the period",
    });
    blocks.push({
      kind: "trend",
      points: callPoints,
      previous: pointsFor(input.range, prevNow, zone, previous.buckets).map(
        (point) => point.value
      ),
      title: "Calls vs previous period",
      tone: "info",
    });

    const slices = [...calls.outcomes.entries()]
      .map(([status, value]) => ({
        label: OUTCOME[status]?.label ?? status,
        tone: OUTCOME[status]?.tone ?? "neutral",
        value,
      }))
      .filter((slice) => slice.value > 0);
    if (slices.length > 0) {
      blocks.push({ kind: "share", slices, title: "Call outcomes" });
    }
    busy = addGrids(busy, calls.grid);
  }

  if (wanted.has("conversations")) {
    const messages = await messageActivity({
      period: { start },
      range: input.range,
      userId: input.userId,
      zone,
    });
    const previous = await messageActivity({
      period: { end: start, start: prevStart },
      range: input.range,
      userId: input.userId,
      zone,
    });
    metrics.push({ label: "Messages", value: String(messages.total) });
    const messagePoints = pointsFor(input.range, now, zone, messages.buckets);
    series.push({
      label: "Messages",
      points: messagePoints,
      title: "Messages over the period",
    });
    blocks.push({
      kind: "trend",
      points: messagePoints,
      previous: pointsFor(input.range, prevNow, zone, previous.buckets).map(
        (point) => point.value
      ),
      title: "Messages vs previous period",
      tone: "primary",
    });
    busy = addGrids(busy, messages.grid);
  }

  if (wanted.has("missions")) {
    const missions = (await listMissions(input.userId)).filter(
      (m) => m.createdAt >= start
    );
    const count = (status: string) =>
      missions.filter((m) => m.status === status).length;
    const active = missions.filter(
      (m) => m.status === "active" || m.status === "paused"
    ).length;
    metrics.push(
      { label: "Missions", tone: "violet", value: String(missions.length) },
      { label: "Running", tone: "violet", value: String(active) },
      {
        label: "Completed",
        tone: "success",
        value: String(count("completed")),
      },
      {
        label: "Failed",
        tone: count("failed") > 0 ? "danger" : "neutral",
        value: String(count("failed")),
      }
    );
    tables.push({
      columns: ["Goal", "Status", "Cycles"],
      rows: missions
        .slice(0, TABLE_ROWS)
        .map((m) => [m.goal.slice(0, 80), m.status, String(m.cycles)]),
      title: "Missions",
      tone: "violet",
    });
  }

  if (wanted.has("tasks")) {
    const counts = await openTaskCounts(input.userId, now);
    const openTotal = counts.reduce((sum, row) => sum + row.total, 0);
    const overdueTotal = counts.reduce((sum, row) => sum + row.overdue, 0);
    metrics.push(
      { label: "Open tasks", tone: "primary", value: String(openTotal) },
      {
        label: "Overdue",
        tone: overdueTotal > 0 ? "danger" : "success",
        value: String(overdueTotal),
      }
    );
    const prioritySlices = counts.map((row) => ({
      label: row.priority[0].toUpperCase() + row.priority.slice(1),
      tone:
        PRIORITY_TONE[row.priority as keyof typeof PRIORITY_TONE] ?? "neutral",
      value: row.total,
    }));
    if (prioritySlices.length > 0) {
      blocks.push({
        kind: "share",
        slices: prioritySlices,
        title: "Open tasks by priority",
      });
    }
    const listed = await listTasks({ limit: TABLE_ROWS, userId: input.userId });
    tables.push({
      columns: ["Task", "Priority", "Due"],
      rows: listed.map((task) => [
        task.title.slice(0, 80),
        task.priority,
        task.dueAt ? localDay(task.dueAt, zone) : "—",
      ]),
      title: "Open tasks",
      tone: "primary",
    });
  }

  if (wanted.has("approvals")) {
    const pending = await listPendingApprovals(input.userId);
    metrics.push({
      hint: "Approvals",
      label: "Waiting for you",
      tone: pending.length > 0 ? "warning" : "success",
      value: String(pending.length),
    });
    tables.push({
      columns: ["Action", "Requested"],
      rows: pending
        .slice(0, TABLE_ROWS)
        .map((a) => [a.summary.slice(0, 120), localDay(a.createdAt, zone)]),
      title: "Waiting for approval",
      tone: "warning",
    });
  }

  if (wanted.has("calls") || wanted.has("conversations")) {
    blocks.push({
      columns: Array.from({ length: 24 }, (_, hour) => String(hour)),
      kind: "heatmap",
      rows: [...WEEKDAYS],
      title: "When the business is busy",
      tone: "info",
      values: busy,
    });
  }

  // Follow-up progress, and the follow-ups that need a person to look at them.
  if (
    wanted.has("tasks") ||
    wanted.has("approvals") ||
    wanted.has("missions")
  ) {
    const followups = await db
      .select({
        completedSteps: interactionFollowup.completedSteps,
        error: interactionFollowup.error,
        plan: interactionFollowup.plan,
        status: interactionFollowup.status,
      })
      .from(interactionFollowup)
      .where(
        and(
          eq(interactionFollowup.userId, input.userId),
          gte(interactionFollowup.createdAt, start)
        )
      );
    let actionsTotal = 0;
    let actionsDone = 0;
    let finished = 0;
    for (const row of followups) {
      const plan = row.plan as FollowupPlan | null;
      const steps = plan ? planSteps(plan).length : 0;
      actionsTotal += steps;
      actionsDone += row.completedSteps.filter((index) => index < steps).length;
      if (row.status === "done") {
        finished += 1;
      }
    }
    if (followups.length > 0) {
      blocks.push({
        items: [
          {
            done: finished,
            label: "Follow-ups finished",
            tone: "success",
            total: followups.length,
          },
          {
            done: actionsDone,
            label: "Actions completed",
            tone: "primary",
            total: actionsTotal,
          },
        ],
        kind: "progress",
        title: "Follow-ups after calls and meetings",
      });
    }

    const attention = await collectAttention({
      now,
      since: start,
      timeZone: zone,
      userId: input.userId,
    });
    blocks.push({
      items: attention,
      kind: "attention",
      title: "Needs your attention",
    });
  }

  // Autopilot: the goals the agent is working toward, read from the same status as the card and tab.
  if (wanted.has("autopilot")) {
    const statuses = await loadAutopilotStatuses(input.userId);
    const sum = (pick: (item: (typeof statuses)[number]) => number) =>
      statuses.reduce((total, item) => total + pick(item), 0);
    metrics.push(
      {
        hint: "Across your autopilots",
        label: "Autopilot leads",
        tone: "info",
        value: String(sum((item) => item.counts.found)),
      },
      {
        hint: "Messages awaiting a reply",
        label: "Waiting for reply",
        tone: "warning",
        value: String(sum((item) => item.counts.waiting)),
      },
      {
        hint: "Leads who answered",
        label: "Replies",
        tone: "success",
        value: String(sum((item) => item.counts.replied)),
      }
    );
  }

  // Spend and agent performance, read in their own module.
  if (wanted.has("spend") || wanted.has("performance")) {
    const extra = await buildSpendAndPerformance({
      now,
      range: input.range,
      timeZone: zone,
      userId: input.userId,
      wanted,
    });
    metrics.push(...extra.metrics);
    tables.push(...extra.tables);
  }

  return {
    blocks,
    generatedAt: now.toISOString(),
    metrics,
    range: input.range,
    series,
    tables,
    title: "Business overview",
  };
}
