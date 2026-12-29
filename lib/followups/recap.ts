import "server-only";

import { eq } from "drizzle-orm";
import { createTask } from "@/lib/business/store";
import { db } from "@/lib/db/queries";
import {
  type FollowupRecap,
  interactionFollowup,
  type MissionApproval,
  user,
} from "@/lib/db/schema";
import { recapMayAutoSend } from "@/lib/followups/contact-rules";
import type { ResolvedContact } from "@/lib/followups/contacts";
import { resolveInteractionContacts } from "@/lib/followups/contacts";
import type { FollowupPlan } from "@/lib/followups/plan";
import { planLooksPrivate } from "@/lib/followups/plan";
import type { FollowupSource } from "@/lib/followups/rules";
import { followupKey } from "@/lib/followups/rules";
import {
  connectedMailToolkit,
  type FollowupSendPayload,
  mailboxLabel,
  mailSendCall,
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
  return contacts.filter((item) => item.emails.length > 0);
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
  await createTask({
    description: `${input.reason}\n\n${input.body}`,
    idempotencyKey: `${input.key}:recap:owner-send`,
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
  recapStatus: RecapStatus;
  unresolved: string[];
}> {
  const key = followupKey(input.source);
  const recap = recapFromPlan(input.plan);
  const resolved = await resolveInteractionContacts(input.userId, input.source);
  if (!recap) {
    await saveRecapState({
      key,
      recap: null,
      recapStatus: "skipped",
      unresolved: resolved.unresolved,
    });
    return { recapStatus: "skipped", unresolved: resolved.unresolved };
  }

  const emails = emailContacts(resolved.contacts);
  const phones = phoneContacts(resolved.contacts);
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
    return { recapStatus: "owner_task", unresolved: resolved.unresolved };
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
    return { recapStatus: "owner_task", unresolved: resolved.unresolved };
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
  const payload: FollowupSendPayload = {
    ...payloadBase,
    input: call.input,
    mailbox: toolkit,
    toolName: call.toolName,
  };
  const recipients = payload.recipients.map((item) => item.address).join(", ");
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
    return { recapStatus, unresolved: resolved.unresolved };
  }

  const [owner] = await db
    .select({ autoSendRecap: user.autoSendRecap })
    .from(user)
    .where(eq(user.id, input.userId))
    .limit(1);
  const autoSend = recapMayAutoSend({
    autoSendRecap: owner?.autoSendRecap === true,
    channel: "email",
    knownVerified: emails.every(
      (item) => item.verified && item.alreadyKnown && item.emails.length > 0
    ),
    newCommitmentsOnOwnerBehalf: recapHasNewOwnerCommitments(input.plan),
    newRecipients: emails.some((item) => !item.alreadyKnown),
    sourceKind: input.source.kind,
    wasInInteraction: emails.length > 0,
  });

  if (autoSend && approval.status === "pending") {
    const { decideApproval } = await import("@/lib/missions/store");
    await decideApproval(approval.id, {
      decision: "approved",
      note: "Auto-sent under the owner's recap rule.",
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
    return { recapStatus, unresolved: resolved.unresolved };
  }

  await saveRecapState({
    key,
    recap,
    recapStatus: "awaiting_approval",
    unresolved: resolved.unresolved,
  });
  return {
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
  await db
    .update(interactionFollowup)
    .set({ recapStatus: input.status, updatedAt: new Date() })
    .where(eq(interactionFollowup.key, payload.sourceKey));
}
