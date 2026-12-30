import "server-only";

import { and, eq } from "drizzle-orm";
import { updateTask } from "@/lib/business/store";
import { db } from "@/lib/db/queries";
import { interactionFollowup, task } from "@/lib/db/schema";
import { resumeChaseAfterVerifiedContact } from "@/lib/followups/chase";
import { followupPlanSchema } from "@/lib/followups/plan";
import { prepareInteractionRecap } from "@/lib/followups/recap";
import { parseFollowupKey } from "@/lib/followups/rules";

const RESUMABLE_RECAP = new Set(["drafted", "failed", "owner_task"]);

async function cancelRecapOwnerTask(userId: string, followupKey: string) {
  const [ownerTask] = await db
    .select({ id: task.id, status: task.status })
    .from(task)
    .where(
      and(
        eq(task.userId, userId),
        eq(task.idempotencyKey, `${followupKey}:recap:owner-send`)
      )
    )
    .limit(1);
  if (
    ownerTask &&
    ownerTask.status !== "done" &&
    ownerTask.status !== "cancelled"
  ) {
    await updateTask({
      patch: { status: "cancelled" },
      taskId: ownerTask.id,
      userId,
    });
  }
}

// After the owner confirms a verified address, recreate a missing recap
// approval and resume commitment chasing. Safe to call more than once.
export async function resumeFollowupAfterContact(input: {
  followupKey: string;
  userId: string;
}): Promise<void> {
  const source = parseFollowupKey(input.followupKey);
  if (!source) {
    return;
  }
  const [row] = await db
    .select()
    .from(interactionFollowup)
    .where(
      and(
        eq(interactionFollowup.key, input.followupKey),
        eq(interactionFollowup.userId, input.userId)
      )
    )
    .limit(1);
  if (!row) {
    return;
  }
  const recapAlreadyWaiting =
    row.recapStatus === "awaiting_approval" || row.recapStatus === "sent";
  const followupFinished = row.status === "done";
  const recapNeedsResume =
    !recapAlreadyWaiting &&
    (followupFinished || row.recapStatus === "owner_task");
  if (recapNeedsResume) {
    const parsed = followupPlanSchema.safeParse(row.plan);
    if (
      parsed.success &&
      parsed.data.recap &&
      (!row.recapStatus || RESUMABLE_RECAP.has(row.recapStatus))
    ) {
      const recap = await prepareInteractionRecap({
        plan: parsed.data,
        source,
        userId: input.userId,
      });
      if (
        recap.recapStatus === "awaiting_approval" ||
        recap.recapStatus === "sent"
      ) {
        await cancelRecapOwnerTask(input.userId, input.followupKey);
      }
    }
  }
  if (followupFinished || row.recapStatus === "owner_task") {
    await resumeChaseAfterVerifiedContact({
      followupKey: input.followupKey,
      userId: input.userId,
    });
  }
}
