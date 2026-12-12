import "server-only";

import { and, desc, eq, gte, lt } from "drizzle-orm";
import { listTasks } from "@/lib/business/store";
import {
  formatCount,
  formatDuration,
  formatMoney,
  percentChange,
} from "@/lib/dashboard/format";
import {
  bucketLabels,
  previousWindow,
  rangeStart,
} from "@/lib/dashboard/range";
import {
  DASHBOARD_SECTIONS,
  type DashboardData,
  type DashboardMetric,
  type DashboardRange,
  type DashboardSection,
  type DashboardSeries,
  type DashboardTable,
} from "@/lib/dashboard/types";
import { db } from "@/lib/db/queries";
import { chat, message, voiceCall } from "@/lib/db/schema";
import { listMissions, listPendingApprovals } from "@/lib/missions/store";
import { usageBetween } from "@/lib/usage/usage";

const ROW_LIMIT = 5000;
const TABLE_ROWS = 8;

// Counts moments into the buckets of the range, using the bucket keys from `bucketLabels`.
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

function callsBetween(userId: string, start: Date, end: Date) {
  return db
    .select({
      direction: voiceCall.direction,
      durationSeconds: voiceCall.durationSeconds,
      startedAt: voiceCall.startedAt,
    })
    .from(voiceCall)
    .where(
      and(
        eq(voiceCall.userId, userId),
        gte(voiceCall.startedAt, start),
        lt(voiceCall.startedAt, end)
      )
    )
    .orderBy(desc(voiceCall.startedAt))
    .limit(ROW_LIMIT);
}

function messagesBetween(userId: string, start: Date, end: Date) {
  return db
    .select({ createdAt: message.createdAt })
    .from(message)
    .innerJoin(chat, eq(chat.id, message.chatId))
    .where(
      and(
        eq(chat.userId, userId),
        gte(message.createdAt, start),
        lt(message.createdAt, end)
      )
    )
    .limit(ROW_LIMIT);
}

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

// Builds the dashboard from the owner's own records, for the sections asked for. Every number
// that has a previous period also carries the change against it.
export async function buildDashboard(input: {
  now?: Date;
  range: DashboardRange;
  sections?: DashboardSection[];
  userId: string;
}): Promise<DashboardData> {
  const now = input.now ?? new Date();
  const start = rangeStart(input.range, now);
  const prior = previousWindow(input.range, now);
  const sections = input.sections?.length
    ? input.sections
    : [...DASHBOARD_SECTIONS];
  const wanted = new Set(sections);
  const metrics: DashboardMetric[] = [];
  const series: DashboardSeries[] = [];
  const tables: DashboardTable[] = [];
  const { userId } = input;

  const metric = (
    label: string,
    value: string,
    options: {
      change?: number | null;
      goodWhenUp?: boolean;
      hint?: string;
      sparkline?: number[];
    } = {}
  ) => {
    metrics.push({
      change: options.change ?? null,
      goodWhenUp: options.goodWhenUp ?? true,
      hint: options.hint,
      label,
      sparkline: options.sparkline ?? [],
      value,
    });
  };

  if (wanted.has("calls")) {
    const [current, before] = await Promise.all([
      callsBetween(userId, start, now),
      callsBetween(userId, prior.start, prior.end),
    ]);
    const seconds = sum(current.map((call) => call.durationSeconds ?? 0));
    const previousSeconds = sum(
      before.map((call) => call.durationSeconds ?? 0)
    );
    const outbound = current.filter(
      (call) => call.direction === "outbound"
    ).length;
    const points = countPerBucket(
      input.range,
      now,
      current.map((call) => call.startedAt)
    );
    metric("Calls", formatCount(current.length), {
      change: percentChange(current.length, before.length),
      sparkline: points.map((point) => point.value),
    });
    metric("Talk time", formatDuration(seconds), {
      change: percentChange(seconds, previousSeconds),
    });
    metric("Outbound", formatCount(outbound), { hint: "Placed by Yed" });
    series.push({
      label: "Calls",
      points,
      section: "calls",
      title: "Calls over the period",
    });
  }

  if (wanted.has("conversations")) {
    const [current, before] = await Promise.all([
      messagesBetween(userId, start, now),
      messagesBetween(userId, prior.start, prior.end),
    ]);
    const points = countPerBucket(
      input.range,
      now,
      current.map((row) => row.createdAt)
    );
    metric("Messages", formatCount(current.length), {
      change: percentChange(current.length, before.length),
      sparkline: points.map((point) => point.value),
    });
    series.push({
      label: "Messages",
      points,
      section: "conversations",
      title: "Messages over the period",
    });
  }

  if (wanted.has("spend")) {
    const [current, before] = await Promise.all([
      usageBetween(userId, start, now),
      usageBetween(userId, prior.start, prior.end),
    ]);
    const total = sum(current.map((row) => row.estimatedCostUsd));
    const previousTotal = sum(before.map((row) => row.estimatedCostUsd));
    metric("Spend", formatMoney(total), {
      change: percentChange(total, previousTotal),
      goodWhenUp: false,
      hint: "Estimated, before billing",
    });
    tables.push({
      columns: ["Usage", "Quantity", "Estimated cost"],
      hrefs: current.map(() => "/usage"),
      rows: current
        .sort((a, b) => b.estimatedCostUsd - a.estimatedCostUsd)
        .slice(0, TABLE_ROWS)
        .map((row) => [
          row.kind.replace(/_/g, " "),
          formatCount(row.quantity),
          formatMoney(row.estimatedCostUsd),
        ]),
      section: "spend",
      title: "Spend by usage",
    });
  }

  if (wanted.has("missions") || wanted.has("performance")) {
    const missions = await listMissions(userId);
    const inWindow = missions.filter((mission) => mission.createdAt >= start);
    const inPrior = missions.filter(
      (mission) =>
        mission.createdAt >= prior.start && mission.createdAt < prior.end
    );
    const count = (list: typeof missions, status: string) =>
      list.filter((mission) => mission.status === status).length;

    if (wanted.has("missions")) {
      const running = inWindow.filter(
        (mission) => mission.status === "active" || mission.status === "paused"
      ).length;
      metric("Missions", formatCount(inWindow.length), {
        change: percentChange(inWindow.length, inPrior.length),
      });
      metric("Running", formatCount(running));
      tables.push({
        columns: ["Goal", "Status", "Cycles"],
        hrefs: inWindow
          .slice(0, TABLE_ROWS)
          .map((mission) => `/missions/${mission.id}`),
        rows: inWindow
          .slice(0, TABLE_ROWS)
          .map((mission) => [
            mission.goal.slice(0, 80),
            mission.status,
            String(mission.cycles),
          ]),
        section: "missions",
        title: "Missions",
      });
    }

    if (wanted.has("performance")) {
      const completed = count(inWindow, "completed");
      const failed = count(inWindow, "failed");
      const finished = completed + failed;
      const stalled = inWindow.filter(
        (mission) =>
          mission.status === "failed" &&
          mission.lastError?.includes("no progress")
      ).length;
      const finishedPrior =
        count(inPrior, "completed") + count(inPrior, "failed");
      const rate =
        finished === 0 ? null : Math.round((completed / finished) * 100);
      const finishedCycles = inWindow
        .filter((mission) => mission.status === "completed")
        .map((mission) => mission.cycles);
      const averageCycles =
        finishedCycles.length === 0
          ? null
          : Math.round((sum(finishedCycles) / finishedCycles.length) * 10) / 10;
      metric("Success rate", rate === null ? "—" : `${rate}%`, {
        change: percentChange(finished, finishedPrior),
        hint:
          finished === 0
            ? "No missions finished yet"
            : `${completed} of ${finished} finished`,
      });
      metric("Stalled", formatCount(stalled), {
        goodWhenUp: false,
        hint: "Stopped making progress",
      });
      metric(
        "Average cycles",
        averageCycles === null ? "—" : String(averageCycles),
        { hint: "Of completed missions" }
      );
    }
  }

  if (wanted.has("tasks")) {
    const open = await listTasks({ limit: 200, userId });
    const overdue = open.filter((task) => task.dueAt && task.dueAt < now);
    metric("Open tasks", formatCount(open.length));
    metric("Overdue", formatCount(overdue.length), { goodWhenUp: false });
    tables.push({
      columns: ["Task", "Priority", "Due"],
      hrefs: open.slice(0, TABLE_ROWS).map(() => "/workbook?tab=tasks"),
      rows: open
        .slice(0, TABLE_ROWS)
        .map((task) => [
          task.title.slice(0, 80),
          task.priority,
          task.dueAt ? task.dueAt.toISOString().slice(0, 10) : "—",
        ]),
      section: "tasks",
      title: "Open tasks",
    });
  }

  if (wanted.has("approvals")) {
    const pending = await listPendingApprovals(userId);
    metric("Waiting for you", formatCount(pending.length), {
      goodWhenUp: false,
      hint: "Approvals",
    });
    tables.push({
      columns: ["Action", "Requested"],
      hrefs: pending.slice(0, TABLE_ROWS).map(() => null),
      rows: pending
        .slice(0, TABLE_ROWS)
        .map((a) => [
          a.summary.slice(0, 120),
          a.createdAt.toISOString().slice(0, 10),
        ]),
      section: "approvals",
      title: "Waiting for approval",
    });
  }

  return {
    generatedAt: now.toISOString(),
    metrics,
    range: input.range,
    sections,
    series,
    tables,
    title: "Business overview",
  };
}
