import "server-only";

import { and, desc, eq, gte } from "drizzle-orm";
import { listTasks } from "@/lib/business/store";
import { percentChange, rankAttention } from "@/lib/dashboard/analysis";
import { isNotableDrop, weekKey } from "@/lib/dashboard/trend-rules";
import type { DashboardTone } from "@/lib/dashboard/types";
import { db } from "@/lib/db/queries";
import { interactionFollowup, voiceCall } from "@/lib/db/schema";
import { listMissions, listPendingApprovals } from "@/lib/missions/store";

// What needs the owner, ranked most urgent first. The dashboard and the proactive review use
// the same list, so they can't disagree. Each item has a subject key, which the proactive
// review uses so the owner is not sent the same item again within a day.
export type AttentionItem = {
  detail: string;
  href?: string;
  label: string;
  subject: string;
  tone: DashboardTone;
};

export async function collectAttention(input: {
  now: Date;
  since: Date;
  userId: string;
}): Promise<AttentionItem[]> {
  const open = await listTasks({ limit: 200, userId: input.userId });
  const overdue: AttentionItem[] = open
    .filter((task) => task.dueAt && task.dueAt < input.now)
    .slice(0, 5)
    .map((task) => ({
      detail: `${task.title.slice(0, 90)} · due ${task.dueAt?.toISOString().slice(0, 10)}`,
      href: "/workbook?tab=tasks",
      label: "Overdue task",
      subject: `task:${task.id}:overdue`,
      tone: "danger",
    }));

  const approvals: AttentionItem[] = (await listPendingApprovals(input.userId))
    .slice(0, 5)
    .map((approval) => ({
      detail: approval.summary.slice(0, 120),
      href: "/missions",
      label: "Waiting for your approval",
      subject: `approval:${approval.id}`,
      tone: "warning",
    }));

  const missions: AttentionItem[] = (await listMissions(input.userId))
    .filter(
      (mission) =>
        mission.status === "failed" && mission.createdAt >= input.since
    )
    .slice(0, 3)
    .map((mission) => ({
      detail: mission.goal.slice(0, 90),
      href: "/missions",
      label: "Mission failed",
      subject: `mission:${mission.id}:failed`,
      tone: "danger",
    }));

  const followups = await db
    .select({
      error: interactionFollowup.error,
      key: interactionFollowup.key,
      status: interactionFollowup.status,
    })
    .from(interactionFollowup)
    .where(
      and(
        eq(interactionFollowup.userId, input.userId),
        gte(interactionFollowup.createdAt, input.since)
      )
    )
    .orderBy(desc(interactionFollowup.createdAt))
    .limit(200);
  const followupItems: AttentionItem[] = followups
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
            subject: `followup:${row.key}:failed`,
            tone: "danger",
          }
        : {
            detail: "Some steps need a check.",
            href: "/workbook?tab=followups",
            label: "Follow-up needs a check",
            subject: `followup:${row.key}:check`,
            tone: "warning",
          }
    );

  const trend = await callTrendAttention(input.userId, input.now);
  return rankAttention([
    ...overdue,
    ...approvals,
    ...missions,
    ...followupItems,
    ...(trend ? [trend] : []),
  ]);
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// Calls in the last seven days, against the seven before.
export async function weeklyCallCounts(
  userId: string,
  now: Date
): Promise<{ current: number; previous: number }> {
  const since = new Date(now.getTime() - 2 * WEEK_MS);
  const rows = await db
    .select({ startedAt: voiceCall.startedAt })
    .from(voiceCall)
    .where(and(eq(voiceCall.userId, userId), gte(voiceCall.startedAt, since)))
    .limit(5000);
  const weekStart = now.getTime() - WEEK_MS;
  const current = rows.filter(
    (row) => row.startedAt.getTime() >= weekStart
  ).length;
  return { current, previous: rows.length - current };
}

// A drop of 40% or more against a busy week is flagged, once per week.
async function callTrendAttention(
  userId: string,
  now: Date
): Promise<AttentionItem | null> {
  const { current, previous } = await weeklyCallCounts(userId, now);
  if (!isNotableDrop(current, previous)) {
    return null;
  }
  const change = percentChange(current, previous);
  return {
    detail: `${current} calls in the last 7 days, ${previous} in the 7 days before (${change}%).`,
    href: "/workbook",
    label: "Calls are down",
    subject: `trend:calls:${weekKey(now)}`,
    tone: "warning",
  };
}
