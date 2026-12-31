import "server-only";

import { createTask } from "@/lib/business/store";
import { createEvent } from "@/lib/calendar/service";
import {
  decideFollowupSend,
  saveApprovalProvenance,
} from "@/lib/followups/approval";
import { linkCommitment } from "@/lib/followups/commitments";
import {
  listInteractionContacts,
  resolveVerifiedRecipient,
} from "@/lib/followups/contacts";
import type { FollowupStep } from "@/lib/followups/plan";
import { stepObjectKey } from "@/lib/followups/plan";
import {
  connectedMailToolkit,
  type FollowupSendPayload,
  mailboxLabel,
  mailSendCall,
  resolveMailSendAccount,
  sendApprovedFollowup,
} from "@/lib/followups/send";
import { startMission } from "@/lib/missions/service";
import { createApproval, decideApproval } from "@/lib/missions/store";
import { followupDigestNoticeKey } from "@/lib/owner/notice-rules";
import { notifyOwnerNow } from "@/lib/owner/notify";

const INTERACTION_MISSION_RULES = {
  holdExternalSends: true,
} as const;

async function followupSendPayload(input: {
  contact: string | null;
  draft: string;
  sourceKey: string;
  userId: string;
}): Promise<{
  channel: string;
  payload: Record<string, unknown>;
  reason: string;
  to: string;
}> {
  const contacts = await listInteractionContacts(input.userId, input.sourceKey);
  const resolved = resolveVerifiedRecipient(contacts, input.contact);
  const email = resolved?.emails[0];
  const toolkit = await connectedMailToolkit(input.userId);
  if (email && toolkit) {
    const payload: FollowupSendPayload = {
      body: input.draft,
      channel: "email",
      mailbox: toolkit,
      recipients: [{ address: email, name: resolved?.name ?? input.contact }],
      sourceKey: input.sourceKey,
      subject: "Following up",
    };
    const call = mailSendCall(toolkit, payload);
    const account = await resolveMailSendAccount(input.userId, toolkit);
    return {
      channel: mailboxLabel(toolkit),
      payload: {
        ...payload,
        accountId: account.ok ? account.accountId : null,
        accountLabel: account.ok ? account.accountLabel : null,
        input: call.input,
        mailbox: toolkit,
        toolName: call.toolName,
      },
      reason: `Draft for ${email}. Approving sends this exact text through your connected ${mailboxLabel(toolkit)}.`,
      to: email,
    };
  }
  const phone = resolved?.phones[0];
  if (phone) {
    return {
      channel: "owner task",
      payload: {
        body: input.draft,
        channel: "owner_task",
        contact: phone,
        draft: input.draft,
        recipients: [{ address: phone, name: resolved?.name ?? input.contact }],
        sourceKey: input.sourceKey,
        subject: "Following up",
      },
      reason:
        "This contact has a phone number only. There is no SMS sender, and WhatsApp customer messages are not available for this number, so approving creates a task for you to send it.",
      to: phone,
    };
  }
  return {
    channel: "owner task",
    payload: {
      contact: input.contact,
      draft: input.draft,
      sourceKey: input.sourceKey,
    },
    reason: toolkit
      ? `No verified address was found for ${input.contact ?? "this contact"}. Approving creates a task for you to send it.`
      : "Gmail and Outlook are not connected, so approving creates a task for you to send it.",
    to: input.contact ?? "the named contact",
  };
}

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
      const draft = step.payload.draft?.trim() || "No draft was written.";
      const send = await followupSendPayload({
        contact: step.payload.contact,
        draft,
        sourceKey: key,
        userId,
      });
      const decision =
        send.payload.channel === "email" &&
        typeof send.payload.toolName === "string"
          ? await decideFollowupSend({
              payload: send.payload,
              userId,
            })
          : null;
      if (decision?.disposition === "owner_task") {
        await createTask({
          description: `${decision.reason}\n\n${draft}`,
          idempotencyKey: `${objectKey}:owner-send`,
          title: `Send this follow-up to ${send.to}`.slice(0, 200),
          userId,
        });
        return {};
      }
      const approval = await createApproval({
        action: step.action,
        idempotencyKey: objectKey,
        missionId: null,
        payload: send.payload,
        reason: decision?.reason ?? send.reason,
        summary: `${step.summary}\nTo: ${send.to}\nChannel: ${send.channel}\nDraft: ${draft}`,
        userId,
      });
      await linkCommitment({
        approvalId: approval.id,
        commitmentKeys: step.commitmentKeys,
        followupKey: key,
        userId,
      });
      if (decision && approval.status === "pending") {
        if (decision.allow) {
          await decideApproval(approval.id, {
            decision: "approved",
            note: `Auto-approved by Yed (${decision.approvalMode}): ${decision.reason}`,
          });
          await saveApprovalProvenance({
            approvalId: approval.id,
            approvedBy: "yed",
            mode: decision.approvalMode,
            reason: decision.reason,
          });
          await sendApprovedFollowup({
            approvalId: approval.id,
            userId,
          });
        } else {
          await saveApprovalProvenance({
            approvalId: approval.id,
            approvedBy: "owner",
            mode: decision.approvalMode,
            reason: decision.reason,
          });
        }
      }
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

export function notifyFollowupSummary(
  userId: string,
  text: string,
  followupKey?: string
) {
  return notifyOwnerNow({
    dedupeKey: followupKey ? followupDigestNoticeKey(followupKey) : undefined,
    text,
    userId,
  });
}
