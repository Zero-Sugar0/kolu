import "server-only";

import { and, eq, isNull } from "drizzle-orm";
import { createTask } from "@/lib/business/store";
import { db } from "@/lib/db/queries";
import { interactionFollowup, missionApproval } from "@/lib/db/schema";
import { APPROVAL_TTL_MS } from "@/lib/missions/rules";
import { expireApproval, finishApprovalSend } from "@/lib/missions/store";
import { approvalReminderNoticeKey } from "@/lib/owner/notice-rules";
import { notifyOwnerNow } from "@/lib/owner/notify";

export const RECAP_REMINDER_BEFORE_MS = 2 * 60 * 60 * 1000;
export const SEND_STALE_MS = 10 * 60 * 1000;

function isFollowupApproval(payload: Record<string, unknown> | null): boolean {
  return Boolean(
    payload &&
      (payload.followupRecap === true || typeof payload.sourceKey === "string")
  );
}

// Standalone follow-up approvals have no mission workflow to expire them.
// Remind once before the 24-hour deadline, then expire and leave an owner task.
async function markRecapStatus(
  payload: Record<string, unknown> | null,
  status: "owner_task" | "skipped" | "failed"
) {
  const sourceKey =
    payload && typeof payload.sourceKey === "string" ? payload.sourceKey : null;
  if (!sourceKey || payload?.followupRecap !== true) {
    return;
  }
  await db
    .update(interactionFollowup)
    .set({ recapStatus: status, updatedAt: new Date() })
    .where(eq(interactionFollowup.key, sourceKey));
}

export async function sweepFollowupApprovals(now = new Date()): Promise<{
  expired: number;
  reminded: number;
  stale: number;
}> {
  const pending = await db
    .select()
    .from(missionApproval)
    .where(
      and(
        eq(missionApproval.status, "pending"),
        isNull(missionApproval.missionId)
      )
    );
  let reminded = 0;
  let expired = 0;
  for (const row of pending) {
    if (!isFollowupApproval(row.payload)) {
      continue;
    }
    const deadline =
      row.expiresAt ?? new Date(row.createdAt.getTime() + APPROVAL_TTL_MS);
    if (deadline.getTime() <= now.getTime()) {
      // biome-ignore lint/performance/noAwaitInLoops: each expired approval is closed in turn
      await expireApproval(row.id);
      await createTask({
        description: row.summary,
        idempotencyKey: `approval:${row.id}:expired`,
        title: "A follow-up approval expired",
        userId: row.userId,
      });
      await markRecapStatus(row.payload, "owner_task");
      expired += 1;
      continue;
    }
    const remindAt = deadline.getTime() - RECAP_REMINDER_BEFORE_MS;
    if (row.remindedAt || now.getTime() < remindAt) {
      continue;
    }
    const delivery = await notifyOwnerNow({
      dedupeKey: approvalReminderNoticeKey(row.id),
      text: "A follow-up message is still waiting for your approval and expires soon. Open Follow-ups to review it.",
      userId: row.userId,
    });
    if (delivery.duplicate) {
      await db
        .update(missionApproval)
        .set({ remindedAt: now })
        .where(
          and(
            eq(missionApproval.id, row.id),
            eq(missionApproval.status, "pending")
          )
        );
      continue;
    }
    if (delivery.limited || delivery.delivered === "none") {
      continue;
    }
    await db
      .update(missionApproval)
      .set({ remindedAt: now })
      .where(
        and(
          eq(missionApproval.id, row.id),
          eq(missionApproval.status, "pending")
        )
      );
    reminded += 1;
  }

  const sending = await db
    .select()
    .from(missionApproval)
    .where(eq(missionApproval.status, "sending"));
  let stale = 0;
  for (const row of sending) {
    if (!isFollowupApproval(row.payload)) {
      continue;
    }
    const started = row.sendingAt ?? row.decidedAt ?? row.createdAt;
    if (now.getTime() - started.getTime() < SEND_STALE_MS) {
      continue;
    }
    // biome-ignore lint/performance/noAwaitInLoops: each stale send is closed in turn
    await finishApprovalSend(
      row.id,
      "unknown",
      "The send was interrupted and may or may not have happened. It was not repeated."
    );
    await markRecapStatus(row.payload, "failed");
    stale += 1;
  }
  return { expired, reminded, stale };
}
