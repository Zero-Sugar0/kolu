import "server-only";

import { and, desc, eq, gte } from "drizzle-orm";
import { listTasks } from "@/lib/business/store";
import { bucketLabels, rangeStart } from "@/lib/dashboard/range";
import {
  DASHBOARD_SECTIONS,
  type DashboardData,
  type DashboardRange,
  type DashboardSection,
} from "@/lib/dashboard/types";
import { db } from "@/lib/db/queries";
import { chat, message, voiceCall } from "@/lib/db/schema";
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

function formatMinutes(seconds: number): string {
  return `${(seconds / 60).toFixed(seconds >= 600 ? 0 : 1)} min`;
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

  if (wanted.has("calls")) {
    const calls = await db
      .select({
        direction: voiceCall.direction,
        durationSeconds: voiceCall.durationSeconds,
        startedAt: voiceCall.startedAt,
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
      { label: "Calls", tone: "info", value: String(calls.length) },
      { label: "Talk time", tone: "info", value: formatMinutes(seconds) },
      {
        hint: "Placed by Yed",
        label: "Outbound",
        tone: "info",
        value: String(outbound),
      }
    );
    series.push({
      label: "Calls",
      points: countPerBucket(
        input.range,
        now,
        calls.map((call) => call.startedAt)
      ),
      title: "Calls over the period",
      tone: "info",
    });
  }

  if (wanted.has("conversations")) {
    const rows = await db
      .select({ createdAt: message.createdAt })
      .from(message)
      .innerJoin(chat, eq(chat.id, message.chatId))
      .where(and(eq(chat.userId, input.userId), gte(message.createdAt, start)))
      .limit(ROW_LIMIT);
    metrics.push({
      label: "Messages",
      tone: "primary",
      value: String(rows.length),
    });
    series.push({
      label: "Messages",
      points: countPerBucket(
        input.range,
        now,
        rows.map((row) => row.createdAt)
      ),
      title: "Messages over the period",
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

  return {
    generatedAt: now.toISOString(),
    metrics,
    range: input.range,
    series,
    tables,
    title: "Business overview",
  };
}
