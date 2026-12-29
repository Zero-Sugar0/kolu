import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  type InteractionCommitment,
  interactionCommitment,
} from "@/lib/db/schema";
import {
  commitmentKey,
  type FollowupCommitmentPlan,
} from "@/lib/followups/plan";
import type { FollowupSource } from "@/lib/followups/rules";
import { followupKey } from "@/lib/followups/rules";

export async function saveCommitments(input: {
  commitments: FollowupCommitmentPlan[];
  source: FollowupSource;
  userId: string;
}): Promise<InteractionCommitment[]> {
  const followup = followupKey(input.source);
  const saved: InteractionCommitment[] = [];
  for (const [index, item] of input.commitments.entries()) {
    const key = commitmentKey(followup, index);
    // biome-ignore lint/performance/noAwaitInLoops: each commitment is upserted by its unique key
    const [row] = await db
      .insert(interactionCommitment)
      .values({
        assignee: item.assignee,
        assigneeType: item.assigneeType,
        description: item.description,
        dueAt: item.dueAt ? new Date(item.dueAt) : null,
        evidenceQuote: item.evidenceQuote,
        followupKey: followup,
        key,
        priority: item.priority,
        sourceId: input.source.id,
        sourceKind: input.source.kind,
        userId: input.userId,
      })
      .onConflictDoUpdate({
        set: {
          assignee: item.assignee,
          assigneeType: item.assigneeType,
          description: item.description,
          dueAt: item.dueAt ? new Date(item.dueAt) : null,
          evidenceQuote: item.evidenceQuote,
          priority: item.priority,
          updatedAt: new Date(),
        },
        target: [interactionCommitment.userId, interactionCommitment.key],
      })
      .returning();
    if (row) {
      saved.push(row);
    }
  }
  return saved;
}

export async function linkCommitment(input: {
  approvalId?: string | null;
  calendarEventId?: string | null;
  followupKey: string;
  missionId?: string | null;
  taskId?: string | null;
  userId: string;
}): Promise<void> {
  const rows = await db
    .select()
    .from(interactionCommitment)
    .where(
      and(
        eq(interactionCommitment.userId, input.userId),
        eq(interactionCommitment.followupKey, input.followupKey)
      )
    );
  const open = rows.find(
    (row) =>
      !row.taskId && !row.missionId && !row.approvalId && !row.calendarEventId
  );
  const target = open ?? rows[0];
  if (!target) {
    return;
  }
  await db
    .update(interactionCommitment)
    .set({
      approvalId: input.approvalId ?? target.approvalId,
      calendarEventId: input.calendarEventId ?? target.calendarEventId,
      missionId: input.missionId ?? target.missionId,
      taskId: input.taskId ?? target.taskId,
      updatedAt: new Date(),
    })
    .where(eq(interactionCommitment.id, target.id));
}

export function listCommitments(userId: string, followupKeyValue: string) {
  return db
    .select()
    .from(interactionCommitment)
    .where(
      and(
        eq(interactionCommitment.userId, userId),
        eq(interactionCommitment.followupKey, followupKeyValue)
      )
    );
}
