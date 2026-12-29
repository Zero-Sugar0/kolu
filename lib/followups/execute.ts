import "server-only";

import { createTask } from "@/lib/business/store";
import { createEvent } from "@/lib/calendar/service";
import { linkCommitment } from "@/lib/followups/commitments";
import type { FollowupStep } from "@/lib/followups/plan";
import { stepObjectKey } from "@/lib/followups/plan";
import { startMission } from "@/lib/missions/service";
import { createApproval } from "@/lib/missions/store";
import { notifyOwnerNow } from "@/lib/owner/notify";

const INTERACTION_MISSION_RULES = {
  holdExternalSends: true,
} as const;

export type StepResult = {
  approvalId?: string;
  calendarEventId?: string;
  missionId?: string;
  taskId?: string;
};

// Runs one step. Each step goes through the same service the rest of the app uses,
// so it is recorded, shown in the Workbench, and subject to the same rules.
// Outside contact never sends anything here: it only creates an approval request.
export async function runFollowupStep(
  userId: string,
  key: string,
  step: FollowupStep
): Promise<StepResult> {
  const objectKey = stepObjectKey(key, step);
  switch (step.type) {
    case "task": {
      const { task } = await createTask({
        assignee: step.assignee ?? undefined,
        description: step.description || undefined,
        dueAt: step.dueAt ? new Date(step.dueAt) : undefined,
        idempotencyKey: objectKey,
        title: step.title,
        userId,
      });
      await linkCommitment({
        commitmentKeys: step.commitmentKeys,
        followupKey: key,
        taskId: task.id,
        userId,
      });
      return { taskId: task.id };
    }

    case "mission": {
      const mission = await startMission({
        goal: step.goal,
        idempotencyKey: objectKey,
        notify: false,
        rules: INTERACTION_MISSION_RULES,
        title: step.title,
        userId,
      });
      await linkCommitment({
        commitmentKeys: step.commitmentKeys,
        followupKey: key,
        missionId: mission.id,
        userId,
      });
      return { missionId: mission.id };
    }

    case "quick": {
      // One cycle: it runs now and finishes, instead of checking in over days.
      const mission = await startMission({
        goal: step.goal,
        idempotencyKey: objectKey,
        notify: false,
        rules: { ...INTERACTION_MISSION_RULES, maxCycles: 1 },
        title: step.title,
        userId,
      });
      await linkCommitment({
        commitmentKeys: step.commitmentKeys,
        followupKey: key,
        missionId: mission.id,
        userId,
      });
      return { missionId: mission.id };
    }

    case "calendar": {
      const startsAt = new Date(step.startsAt);
      const remindAt = startsAt.getTime() > Date.now() ? startsAt : undefined;
      const event = await createEvent({
        idempotencyKey: objectKey,
        notes: step.notes || null,
        remindAt: remindAt ?? null,
        source: "agent",
        startsAt,
        title: step.title,
        userId,
      });
      await linkCommitment({
        calendarEventId: event.id,
        commitmentKeys: step.commitmentKeys,
        followupKey: key,
        userId,
      });
      return { calendarEventId: event.id };
    }

    case "approval": {
      const recipient = step.payload.contact ?? "the named contact";
      const draft = step.payload.draft?.trim() || "No draft was written.";
      const approval = await createApproval({
        action: step.action,
        idempotencyKey: objectKey,
        missionId: null,
        payload: {
          contact: step.payload.contact,
          draft: step.payload.draft,
          sourceKey: key,
        },
        reason: `Draft for ${recipient}. Nothing is sent until you approve. After you approve, a task is created so you can send it.`,
        summary: `${step.summary}\nTo: ${recipient}\nDraft: ${draft}`,
        userId,
      });
      await linkCommitment({
        approvalId: approval.id,
        commitmentKeys: step.commitmentKeys,
        followupKey: key,
        userId,
      });
      return { approvalId: approval.id };
    }
    default:
      return {};
  }
}

export function ownerSummaryText(input: {
  counts: {
    approvals: number;
    calendar: number;
    missions: number;
    tasks: number;
  };
  summary: string;
  unconfirmed: string[];
}): string {
  const parts = [
    input.counts.tasks > 0 ? `${input.counts.tasks} task(s)` : null,
    input.counts.missions > 0 ? `${input.counts.missions} mission(s)` : null,
    input.counts.calendar > 0
      ? `${input.counts.calendar} calendar item(s)`
      : null,
    input.counts.approvals > 0
      ? `${input.counts.approvals} waiting for your approval`
      : null,
  ].filter(Boolean);
  const added = parts.length > 0 ? ` Added: ${parts.join(", ")}.` : "";
  const check =
    input.unconfirmed.length > 0
      ? ` Please check these, because they may already have been done: ${input.unconfirmed.join("; ")}.`
      : "";
  return `After your recent conversation: ${input.summary}${added}${check}`;
}

export function notifyFollowupSummary(userId: string, text: string) {
  return notifyOwnerNow({ text, userId });
}
