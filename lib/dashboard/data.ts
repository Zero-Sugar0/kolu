import "server-only";

import { and, desc, eq, gte, lt } from "drizzle-orm";
import { loadAutopilotStatuses } from "@/lib/autopilot/store";
import { listTasks } from "@/lib/business/store";
import {
  heatmapCounts,
  previousNow,
  rankAttention,
  WEEKDAYS,
} from "@/lib/dashboard/analysis";
import { buildSpendAndPerformance } from "@/lib/dashboard/extra-sections";
import { bucketLabels, rangeStart } from "@/lib/dashboard/range";
import {
  DASHBOARD_SECTIONS,
  type DashboardAttention,
  type DashboardBlock,
  type DashboardData,
  type DashboardRange,
  type DashboardSection,
} from "@/lib/dashboard/types";
import { db } from "@/lib/db/queries";
import { chat, interactionFollowup, message, voiceCall } from "@/lib/db/schema";
import { type FollowupPlan, planSteps } from "@/lib/followups/plan";
import { listMissions, listPendingApprovals } from "@/lib/missions/store";

const ROW_LIMIT = 5000;
const TABLE_ROWS = 8;

function countPerBucket(
  range: DashboardRange,
  now: Date,
  times: Date[]
): { label: string; value: number }[] {
  const buckets = bucketLabels(range, now);
  const counts = new Map(buckets.map((bucket) => [bucket.key, 0]));
  for (const time of times) {
    const key =
      range === "today"
        ? time.toISOString().slice(11, 13)
        : time.toISOString().slice(0, 10);
    if (counts.has(key)) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return buckets.map((bucket) => ({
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

// Attention items, each read from the owner's own records and linked to where it is dealt with.
async function overdueAttention(userId: string, now: Date) {
  const open = await listTasks({ limit: 200, userId });
  return open
    .filter((task) => task.dueAt && task.dueAt < now)
    .slice(0, 3)
    .map((task) => ({
      detail: `${task.title.slice(0, 90)} · due ${task.dueAt?.toISOString().slice(0, 10)}`,
      href: "/workbook?tab=tasks",
      label: "Overdue task",
      tone: "danger" as const,
    }));
}

async function approvalAttention(userId: string) {
  const pending = await listPendingApprovals(userId);
  return pending.slice(0, 3).map((approval) => ({
    detail: approval.summary.slice(0, 120),
    href: "/missions",
    label: "Waiting for your approval",
    tone: "warning" as const,
  }));
}

async function failedMissionAttention(userId: string, start: Date) {
  const missions = (await listMissions(userId)).filter(
    (mission) => mission.status === "failed" && mission.createdAt >= start
  );
  return missions.slice(0, 2).map((mission) => ({
    detail: mission.goal.slice(0, 90),
    href: "/missions",
    label: "Mission failed",
    tone: "danger" as const,
  }));
}

// Builds the dashboard from the owner's own records. Only the sections asked for are read.
// The agent adds anything else it fetched (for example from a connected CRM) through the tool.
export async function buildDashboard(input: {
  now?: Date;
  range: DashboardRange;
  sections: DashboardSection[];
  userId: string;
}): Promise<DashboardData> {
  const now = input.now ?? new Date();
  const start = rangeStart(input.range, now);
  const wanted = new Set(
    input.sections.length > 0 ? input.sections : DASHBOARD_SECTIONS
  );
  const metrics: DashboardData["metrics"] = [];
  const series: DashboardData["series"] = [];
  const tables: DashboardData["tables"] = [];
  const blocks: DashboardBlock[] = [];

  // The previous period, the same length as the current one, for the trend lines.
  const prevNow = previousNow(input.range, now);
  const prevStart = rangeStart(input.range, prevNow);

  const callTimes: Date[] = [];

  if (wanted.has("calls")) {
    const calls = await db
      .select({
        direction: voiceCall.direction,
        durationSeconds: voiceCall.durationSeconds,
        startedAt: voiceCall.startedAt,
        status: voiceCall.status,
      })
      .from(voiceCall)
      .where(
        and(eq(voiceCall.userId, input.userId), gte(voiceCall.startedAt, start))
      )
      .orderBy(desc(voiceCall.startedAt))
      .limit(ROW_LIMIT);
    const seconds = calls.reduce(
      (sum, call) => sum + (call.durationSeconds ?? 0),
      0
    );
    const outbound = calls.filter(
      (call) => call.direction === "outbound"
    ).length;
    metrics.push(
      { label: "Calls", value: String(calls.length) },
      { label: "Talk time", value: formatMinutes(seconds) },
      { hint: "Placed by Yed", label: "Outbound", value: String(outbound) }
    );
    const callPoints = countPerBucket(
      input.range,
      now,
      calls.map((call) => call.startedAt)
    );
    series.push({
      label: "Calls",
      points: callPoints,
      title: "Calls over the period",
    });
    callTimes.push(...calls.map((call) => call.startedAt));

    const previousCalls = await db
      .select({ startedAt: voiceCall.startedAt })
      .from(voiceCall)
      .where(
        and(
          eq(voiceCall.userId, input.userId),
          gte(voiceCall.startedAt, prevStart),
          lt(voiceCall.startedAt, start)
        )
      )
      .limit(ROW_LIMIT);
    blocks.push({
      kind: "trend",
      points: callPoints,
      previous: countPerBucket(
        input.range,
        prevNow,
        previousCalls.map((call) => call.startedAt)
      ).map((point) => point.value),
      title: "Calls vs previous period",
      tone: "info",
    });

    const outcomes = new Map<string, number>();
    for (const call of calls) {
      outcomes.set(call.status, (outcomes.get(call.status) ?? 0) + 1);
    }
    const slices = [...outcomes.entries()]
      .map(([status, value]) => ({
        label: OUTCOME[status]?.label ?? status,
        tone: OUTCOME[status]?.tone ?? "neutral",
        value,
      }))
      .filter((slice) => slice.value > 0);
    if (slices.length > 0) {
      blocks.push({ kind: "share", slices, title: "Call outcomes" });
    }
  }

  const messageTimes: Date[] = [];

  if (wanted.has("conversations")) {
    const rows = await db
      .select({ createdAt: message.createdAt })
      .from(message)
      .innerJoin(chat, eq(chat.id, message.chatId))
      .where(and(eq(chat.userId, input.userId), gte(message.createdAt, start)))
      .limit(ROW_LIMIT);
    metrics.push({ label: "Messages", value: String(rows.length) });
    const messagePoints = countPerBucket(
      input.range,
      now,
      rows.map((row) => row.createdAt)
    );
    series.push({
      label: "Messages",
      points: messagePoints,
      title: "Messages over the period",
    });
    messageTimes.push(...rows.map((row) => row.createdAt));

    const previousRows = await db
      .select({ createdAt: message.createdAt })
      .from(message)
      .innerJoin(chat, eq(chat.id, message.chatId))
      .where(
        and(
          eq(chat.userId, input.userId),
          gte(message.createdAt, prevStart),
          lt(message.createdAt, start)
        )
      )
      .limit(ROW_LIMIT);
    blocks.push({
      kind: "trend",
      points: messagePoints,
      previous: countPerBucket(
        input.range,
        prevNow,
        previousRows.map((row) => row.createdAt)
      ).map((point) => point.value),
      title: "Messages vs previous period",
      tone: "primary",
    });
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
    const open = await listTasks({ limit: 200, userId: input.userId });
    const overdue = open.filter((task) => task.dueAt && task.dueAt < now);
    metrics.push(
      { label: "Open tasks", tone: "primary", value: String(open.length) },
      {
        label: "Overdue",
        tone: overdue.length > 0 ? "danger" : "success",
        value: String(overdue.length),
      }
    );
    const byPriority = new Map<string, number>();
    for (const task of open) {
      byPriority.set(task.priority, (byPriority.get(task.priority) ?? 0) + 1);
    }
    const prioritySlices = [...byPriority.entries()].map(
      ([priority, value]) => ({
        label: priority[0].toUpperCase() + priority.slice(1),
        tone:
          PRIORITY_TONE[priority as keyof typeof PRIORITY_TONE] ?? "neutral",
        value,
      })
    );
    if (prioritySlices.length > 0) {
      blocks.push({
        kind: "share",
        slices: prioritySlices,
        title: "Open tasks by priority",
      });
    }
    tables.push({
      columns: ["Task", "Priority", "Due"],
      rows: open
        .slice(0, TABLE_ROWS)
        .map((task) => [
          task.title.slice(0, 80),
          task.priority,
          task.dueAt ? task.dueAt.toISOString().slice(0, 10) : "—",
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
        .map((a) => [
          a.summary.slice(0, 120),
          a.createdAt.toISOString().slice(0, 10),
        ]),
      title: "Waiting for approval",
      tone: "warning",
    });
  }

  // When the business is busy: calls and messages together, by weekday and hour.
  if (wanted.has("calls") || wanted.has("conversations")) {
    blocks.push({
      columns: Array.from({ length: 24 }, (_, hour) => String(hour)),
      kind: "heatmap",
      rows: [...WEEKDAYS],
      title: "When the business is busy",
      tone: "info",
      values: heatmapCounts([...callTimes, ...messageTimes]),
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
      )
      .limit(ROW_LIMIT);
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

    const followupAttention: DashboardAttention["items"] = followups
      .filter(
        (row) =>
          row.status === "failed" || row.error?.startsWith("Could not confirm")
      )
      .slice(0, 3)
      .map((row) =>
        row.status === "failed"
          ? {
              detail: "The follow-up stopped. Open it to see why.",
              href: "/workbook?tab=followups",
              label: "Follow-up failed",
              tone: "danger" as const,
            }
          : {
              detail: "Some steps need a check.",
              href: "/workbook?tab=followups",
              label: "Follow-up needs a check",
              tone: "warning" as const,
            }
      );

    const attention = rankAttention([
      ...(await overdueAttention(input.userId, now)),
      ...(await approvalAttention(input.userId)),
      ...(await failedMissionAttention(input.userId, start)),
      ...followupAttention,
    ]);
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
