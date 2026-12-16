import "server-only";

import { and, desc, eq, gte } from "drizzle-orm";
import { listTasks } from "@/lib/business/store";
import { rankAttention } from "@/lib/dashboard/analysis";
import type { DashboardTone } from "@/lib/dashboard/types";
import { db } from "@/lib/db/queries";
import { interactionFollowup } from "@/lib/db/schema";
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

  return rankAttention([
    ...overdue,
    ...approvals,
    ...missions,
    ...followupItems,
  ]);
}
