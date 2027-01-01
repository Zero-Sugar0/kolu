import "server-only";

import { and, eq } from "drizzle-orm";
import { createTask } from "@/lib/business/store";
import { db } from "@/lib/db/queries";
import {
  type FollowupRecap,
  interactionFollowup,
  type MissionApproval,
  task,
} from "@/lib/db/schema";
import {
  decideFollowupSend,
  saveFollowupApprovalRecord,
} from "@/lib/followups/approval";
import type { ResolvedContact } from "@/lib/followups/contacts";
import { contactsForFollowup } from "@/lib/followups/contacts";
import type { FollowupPlan } from "@/lib/followups/plan";
import { planLooksPrivate } from "@/lib/followups/plan";
import type { FollowupSource } from "@/lib/followups/rules";
import { followupKey } from "@/lib/followups/rules";
import {
  connectedMailToolkit,
  type FollowupSendPayload,
  mailboxLabel,
  mailSendCall,
  resolveMailSendAccount,
  sendApprovedFollowup,
} from "@/lib/followups/send";
import { createApproval } from "@/lib/missions/store";

export type RecapStatus =
  | "drafted"
  | "awaiting_approval"
  | "sent"
  | "failed"
  | "owner_task"
  | "skipped";

function recapFromPlan(plan: FollowupPlan): FollowupRecap | null {
  if (!plan.recap?.body || !plan.recap.subject) {
    return null;
  }
  if (planLooksPrivate(plan)) {
    return null;
  }
  return plan.recap;
}

function emailContacts(contacts: ResolvedContact[]) {
  return contacts.filter((item) => item.verified && item.emails.length > 0);
}

export function recapHasNewOwnerCommitments(plan: FollowupPlan): boolean {
  if (plan.items.some((item) => item.kind === "outside_contact")) {
    return true;
  }
  return plan.commitments.some(
    (item) => item.assigneeType === "owner" || item.assigneeType === "yed"
  );
}

export function recapStatusFromApproval(
  status: MissionApproval["status"]
): RecapStatus {
  if (status === "sent") {
    return "sent";
  }
  if (status === "pending" || status === "approved" || status === "sending") {
    return "awaiting_approval";
  }
  if (status === "expired") {
    return "owner_task";
  }
  if (status === "rejected") {
    return "skipped";
  }
  return "failed";
}

function phoneContacts(contacts: ResolvedContact[]) {
  return contacts.filter((item) => item.phones.length > 0);
}

async function saveRecapState(input: {
  key: string;
  recap: FollowupRecap | null;
  recapStatus: RecapStatus;
  unresolved: string[];
}) {
  await db
    .update(interactionFollowup)
    .set({
      recap: input.recap,
      recapStatus: input.recapStatus,
      unresolvedParticipants: input.unresolved,
      updatedAt: new Date(),
    })
    .where(eq(interactionFollowup.key, input.key));
}

async function ownerSendTask(input: {
  body: string;
  key: string;
  reason: string;
  title: string;
  userId: string;
}) {
  const idempotencyKey = `${input.key}:recap:owner-send`;
  const [existing] = await db
    .select({ id: task.id })
    .from(task)
    .where(
      and(
        eq(task.userId, input.userId),
        eq(task.idempotencyKey, idempotencyKey)
      )
    )
    .limit(1);
  if (existing) {
    return;
  }
  await createTask({
    description: `${input.reason}\n\n${input.body}`,
    idempotencyKey,
    title: input.title.slice(0, 200),
    userId: input.userId,
  });
}

export async function prepareInteractionRecap(input: {
  plan: FollowupPlan;
  privateInstructions?: string | null;
  source: FollowupSource;
  userId: string;
}): Promise<{
  needsVerifiedEmail: boolean;
  recapStatus: RecapStatus;
  unresolved: string[];
}> {
  const key = followupKey(input.source);
  const recap = recapFromPlan(input.plan);
  const resolved = await contactsForFollowup(input.userId, input.source);
  const emails = emailContacts(resolved.contacts);
  const phones = phoneContacts(resolved.contacts);
  const needsVerifiedEmail = emails.length === 0 && phones.length > 0;
  if (!recap) {
    await saveRecapState({
      key,
      recap: null,
      recapStatus: "skipped",
      unresolved: resolved.unresolved,
    });
    return {
      needsVerifiedEmail,
      recapStatus: "skipped",
      unresolved: resolved.unresolved,
    };
  }

  const toolkit = await connectedMailToolkit(input.userId);

  if (emails.length === 0) {
    const phoneNote =
      phones.length > 0
        ? "This contact has a phone number only. Yed has no SMS sender. WhatsApp customer messages need an open 24-hour window or an approved template with opt-in, and this repo only uses WhatsApp for the owner's own linked updates."
        : "No verified email or phone was found for the participants.";
    await ownerSendTask({
      body: recap.body,
      key,
      reason: phoneNote,
      title: "Send this recap yourself",
      userId: input.userId,
    });
    await saveRecapState({
      key,
      recap,
      recapStatus: "owner_task",
      unresolved: resolved.unresolved,
    });
    return {
      needsVerifiedEmail,
      recapStatus: "owner_task",
      unresolved: resolved.unresolved,
    };
  }

  if (!toolkit) {
    await ownerSendTask({
      body: recap.body,
      key,
      reason:
        "Gmail and Outlook are not connected, so nothing was sent. Connect one of them, or send this recap yourself.",
      title: "Send this recap yourself",
      userId: input.userId,
    });
    await saveRecapState({
      key,
      recap,
      recapStatus: "owner_task",
      unresolved: resolved.unresolved,
    });
    return {
      needsVerifiedEmail,
      recapStatus: "owner_task",
      unresolved: resolved.unresolved,
    };
  }

  const payloadBase: FollowupSendPayload = {
    body: recap.body,
    channel: "email",
    commitmentKey: input.plan.items[0]?.commitmentKey ?? null,
    followupRecap: true,
    mailbox: toolkit,
    recipients: emails.flatMap((item) =>
      item.emails.map((address) => ({
        address,
        name: item.name,
      }))
    ),
    sourceKey: key,
    sourceKind: input.source.kind,
    subject: recap.subject,
  } as FollowupSendPayload & { sourceKind: "meeting" | "call" };
  const call = mailSendCall(toolkit, payloadBase);
  const account = await resolveMailSendAccount(input.userId, toolkit);
  const payload: FollowupSendPayload = {
    ...payloadBase,
    accountId: account.ok ? account.accountId : null,
    accountLabel: account.ok ? account.accountLabel : null,
    input: call.input,
    mailbox: toolkit,
    toolName: call.toolName,
  };
  const recipients = payload.recipients.map((item) => item.address).join(", ");
  const decision = await decideFollowupSend({
    payload,
    userId: input.userId,
  });

  if (decision.disposition === "owner_task") {
    await ownerSendTask({
      body: recap.body,
      key,
      reason: decision.reason,
      title: "Send this recap yourself",
      userId: input.userId,
    });
    await saveRecapState({
      key,
      recap,
      recapStatus: "owner_task",
      unresolved: resolved.unresolved,
    });
    return {
      needsVerifiedEmail,
      recapStatus: "owner_task",
      unresolved: resolved.unresolved,
    };
  }

  const approval = await createApproval({
    action: "send_followup",
    idempotencyKey: `${key}:recap`,
    missionId: null,
    payload: payload as unknown as Record<string, unknown>,
    reason: `Recap for ${recipients}. Approving sends this exact text through your connected ${mailboxLabel(toolkit)}.`,
    summary: `Send recap to ${recipients} via ${mailboxLabel(toolkit)}\nSubject: ${payload.subject}\n${payload.body}`,
    userId: input.userId,
  });

  if (approval.status !== "pending") {
    const recapStatus = recapStatusFromApproval(approval.status);
    await saveRecapState({
      key,
      recap,
      recapStatus,
      unresolved: resolved.unresolved,
    });
    return {
      needsVerifiedEmail,
      recapStatus,
      unresolved: resolved.unresolved,
    };
  }

  if (decision.allow && approval.status === "pending") {
    const { decideApproval } = await import("@/lib/missions/store");
    await decideApproval(approval.id, {
      decision: "approved",
      note: `Auto-approved by Yed (${decision.approvalMode}): ${decision.reason}`,
    });
    await saveFollowupApprovalRecord({
      approvedBy: "yed",
      key,
      mode: decision.approvalMode,
      reason: decision.reason,
    });
    const outcome = await sendApprovedFollowup({
      approvalId: approval.id,
      userId: input.userId,
    });
    const recapStatus: RecapStatus =
      outcome.status === "sent"
        ? "sent"
        : outcome.status === "sending"
          ? "awaiting_approval"
          : "failed";
    await saveRecapState({
      key,
      recap,
      recapStatus,
      unresolved: resolved.unresolved,
    });
    return {
      needsVerifiedEmail,
      recapStatus,
      unresolved: resolved.unresolved,
    };
  }

  await saveFollowupApprovalRecord({
    approvedBy: "owner",
    key,
    mode: decision.approvalMode,
    reason: decision.reason,
  });
  await saveRecapState({
    key,
    recap,
    recapStatus: "awaiting_approval",
    unresolved: resolved.unresolved,
  });
  return {
    needsVerifiedEmail,
    recapStatus: "awaiting_approval",
    unresolved: resolved.unresolved,
  };
}

export async function markRecapFromApproval(input: {
  approvalId: string;
  status: RecapStatus;
  userId: string;
}) {
  const { getApproval } = await import("@/lib/missions/store");
  const approval = await getApproval(input.approvalId);
  const payload = approval?.payload as FollowupSendPayload | null;
  if (!payload?.followupRecap || !payload.sourceKey) {
    return;
  }
  const [current] = await db
    .select({ recapApprovedBy: interactionFollowup.recapApprovedBy })
    .from(interactionFollowup)
    .where(eq(interactionFollowup.key, payload.sourceKey))
    .limit(1);
  await db
    .update(interactionFollowup)
    .set({
      recapApprovalReason:
        input.status === "sent" && current?.recapApprovedBy !== "yed"
          ? "Approved by the owner."
          : undefined,
      recapApprovedBy:
        input.status === "sent"
          ? (current?.recapApprovedBy ?? "owner")
          : current?.recapApprovedBy,
      recapStatus: input.status,
      updatedAt: new Date(),
    })
    .where(eq(interactionFollowup.key, payload.sourceKey));
}
