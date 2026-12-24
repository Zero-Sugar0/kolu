import "server-only";

import { createTask } from "@/lib/business/store";
import { createEvent } from "@/lib/calendar/service";
import type { FollowupStep } from "@/lib/followups/plan";
import { startMission } from "@/lib/missions/service";
import { createApproval } from "@/lib/missions/store";
import { notifyOwnerNow } from "@/lib/owner/notify";

// Runs one step. Each step goes through the same service the rest of the app uses,
// so it is recorded, shown in the Workbench, and subject to the same rules.
// Outside contact never sends anything here: it only creates an approval request.
export async function runFollowupStep(
  userId: string,
  key: string,
  step: FollowupStep
): Promise<void> {
  switch (step.type) {
    case "task":
      await createTask({
        description: step.description || undefined,
        dueAt: step.dueAt ? new Date(step.dueAt) : undefined,
        idempotencyKey: `followup:${key}:${step.index}`,
        title: step.title,
        userId,
      });
      return;

    case "mission":
      await startMission({ goal: step.goal, title: step.title, userId });
      return;

    case "quick":
      // One cycle: it runs now and finishes, instead of checking in over days.
      await startMission({
        goal: step.goal,
        rules: { maxCycles: 1 },
        title: step.title,
        userId,
      });
      return;

    case "calendar":
      await createEvent({
        notes: step.notes || null,
        source: "agent",
        startsAt: new Date(step.startsAt),
        title: step.title,
        userId,
      });
      return;

    case "approval":
      await createApproval({
        action: step.action,
        missionId: null,
        payload: step.payload,
        reason: "A follow-up you asked to be sent later is due now.",
        summary: step.summary,
        userId,
      });
      return;
    default:
      return;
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
  // Titles of steps that may have run in an earlier attempt and could not be confirmed.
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

// Returns how the owner was reached, so the caller can tell a delivered summary from a
// dropped one.
export function notifyFollowupSummary(userId: string, text: string) {
  return notifyOwnerNow({ text, userId });
}
