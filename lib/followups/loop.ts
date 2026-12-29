import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  calendarEvent,
  interactionCommitment,
  interactionFollowup,
  mission,
  missionApproval,
  task,
} from "@/lib/db/schema";
import {
  commitmentIsClosed,
  type LoopStage,
  loopIsComplete,
  nextLoopStage,
} from "@/lib/followups/chase-rules";

export async function refreshCommitmentFromLinkedWork(
  userId: string,
  commitmentId: string,
  now = new Date()
): Promise<void> {
  const [row] = await db
    .select()
    .from(interactionCommitment)
    .where(
      and(
        eq(interactionCommitment.id, commitmentId),
        eq(interactionCommitment.userId, userId)
      )
    )
    .limit(1);
  if (!row || row.status === "done" || row.status === "cancelled") {
    return;
  }
  const linkedTaskId = row.escalationTaskId ?? row.taskId;
  const [taskRow, missionRow, approvalRow, calendarRow] = await Promise.all([
    linkedTaskId
      ? db
          .select({ status: task.status })
          .from(task)
          .where(and(eq(task.id, linkedTaskId), eq(task.userId, userId)))
          .limit(1)
          .then((rows) => rows[0] ?? null)
      : Promise.resolve(null),
    row.missionId
      ? db
          .select({ status: mission.status })
          .from(mission)
          .where(and(eq(mission.id, row.missionId), eq(mission.userId, userId)))
          .limit(1)
          .then((rows) => rows[0] ?? null)
      : Promise.resolve(null),
    row.approvalId
      ? db
          .select({ status: missionApproval.status })
          .from(missionApproval)
          .where(
            and(
              eq(missionApproval.id, row.approvalId),
              eq(missionApproval.userId, userId)
            )
          )
          .limit(1)
          .then((rows) => rows[0] ?? null)
      : Promise.resolve(null),
    row.calendarEventId
      ? db
          .select({
            startsAt: calendarEvent.startsAt,
            status: calendarEvent.status,
          })
          .from(calendarEvent)
          .where(
            and(
              eq(calendarEvent.id, row.calendarEventId),
              eq(calendarEvent.userId, userId)
            )
          )
          .limit(1)
          .then((rows) => rows[0] ?? null)
      : Promise.resolve(null),
  ]);

  if (row.status === "escalated" && taskRow?.status === "done") {
    await db
      .update(interactionCommitment)
      .set({ acknowledgedAt: now, updatedAt: now })
      .where(eq(interactionCommitment.id, row.id));
    return;
  }

  const closed = commitmentIsClosed(
    {
      approvalStatus: approvalRow?.status ?? null,
      calendarStartsAt: calendarRow?.startsAt ?? null,
      calendarStatus: calendarRow?.status ?? null,
      missionStatus: missionRow?.status ?? null,
      status: row.status,
      taskStatus: taskRow?.status ?? null,
    },
    now
  );
  if (!closed) {
    return;
  }
  const nextStatus =
    taskRow?.status === "cancelled" || calendarRow?.status === "cancelled"
      ? "cancelled"
      : "done";
  await db
    .update(interactionCommitment)
    .set({ status: nextStatus, updatedAt: now })
    .where(eq(interactionCommitment.id, row.id));
}

export async function refreshFollowupLoop(
  userId: string,
  followupKey: string
): Promise<LoopStage> {
  const commitments = await db
    .select()
    .from(interactionCommitment)
    .where(
      and(
        eq(interactionCommitment.userId, userId),
        eq(interactionCommitment.followupKey, followupKey)
      )
    );
  for (const row of commitments) {
    // biome-ignore lint/performance/noAwaitInLoops: each commitment is refreshed from its linked work
    await refreshCommitmentFromLinkedWork(userId, row.id);
  }
  const latest = await db
    .select()
    .from(interactionCommitment)
    .where(
      and(
        eq(interactionCommitment.userId, userId),
        eq(interactionCommitment.followupKey, followupKey)
      )
    );
  const [followup] = await db
    .select({
      lastReplyAt: interactionFollowup.lastReplyAt,
      recapStatus: interactionFollowup.recapStatus,
      status: interactionFollowup.status,
    })
    .from(interactionFollowup)
    .where(
      and(
        eq(interactionFollowup.key, followupKey),
        eq(interactionFollowup.userId, userId)
      )
    )
    .limit(1);
  const stage = nextLoopStage({
    anyChasing: latest.some(
      (item) => item.chaseCount > 0 && item.status === "open"
    ),
    anyReplied:
      Boolean(followup?.lastReplyAt) || latest.some((item) => item.repliedAt),
    anySent: followup?.recapStatus === "sent",
    complete: loopIsComplete(latest),
    dispatched: followup?.status === "done",
  });
  await db
    .update(interactionFollowup)
    .set({ loopStage: stage, updatedAt: new Date() })
    .where(
      and(
        eq(interactionFollowup.key, followupKey),
        eq(interactionFollowup.userId, userId)
      )
    );
  return stage;
}
