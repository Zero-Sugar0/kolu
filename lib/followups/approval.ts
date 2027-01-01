import "server-only";

import { and, eq, sql } from "drizzle-orm";
import { leadContactDecision } from "@/lib/autopilot/pre-send";
import { db } from "@/lib/db/queries";
import {
  autopilotLead,
  contact,
  contactIdentifier,
  interactionCommitment,
  interactionFollowup,
  meeting,
  missionApproval,
  voiceCall,
} from "@/lib/db/schema";
import { evaluateApprovalGate } from "@/lib/decisions/approval-gate";
import { loadApprovalMode } from "@/lib/decisions/approval-mode";
import { logDecision } from "@/lib/decisions/audit";
import {
  decisionModelId,
  isDecisionsEnabled,
  isDecisionsShadowMode,
} from "@/lib/decisions/config";
import { isCriticalAction } from "@/lib/decisions/critical";
import type { ApprovalMode } from "@/lib/decisions/types";
import {
  listInteractionContacts,
  resolveVerifiedRecipient,
} from "@/lib/followups/contacts";
import type { FollowupPlan } from "@/lib/followups/plan";
import { planLooksPrivate } from "@/lib/followups/plan";
import { parseFollowupKey } from "@/lib/followups/rules";
import type { FollowupSendPayload } from "@/lib/followups/send";
import { recipientsFromMailPayload } from "@/lib/followups/send";

export type FollowupSendDecision = {
  allow: boolean;
  approvalMode: ApprovalMode | null;
  approvedBy: "owner" | "yed" | null;
  disposition: "ask" | "owner_task" | "send";
  reason: string;
};

const FINANCIAL_OR_LEGAL =
  /\b(pay|payment|invoice|price|pricing|refund|contract|legal|nda|terms)\b/i;

function agreedText(plan: FollowupPlan | null): string {
  if (!plan) {
    return "";
  }
  return [plan.summary, ...plan.decisions, plan.outcome.evidence]
    .filter(Boolean)
    .join("\n");
}

export function followupHasNewFinancialOrLegalCommitment(input: {
  body: string;
  plan: FollowupPlan | null;
}): boolean {
  const draft = input.body;
  if (
    !(
      FINANCIAL_OR_LEGAL.test(draft) ||
      isCriticalAction({
        name: "followup_send",
        payload: { body: draft },
      })
    )
  ) {
    return false;
  }
  const agreed = agreedText(input.plan);
  const draftHits = draft.match(new RegExp(FINANCIAL_OR_LEGAL, "gi")) ?? [];
  return draftHits.some(
    (hit) => !agreed.toLowerCase().includes(hit.toLowerCase())
  );
}

async function interactionUntrustedText(sourceKey: string): Promise<string> {
  const source = parseFollowupKey(sourceKey);
  if (!source) {
    return "";
  }
  try {
    if (source.kind === "meeting") {
      const [row] = await db
        .select({
          chat: meeting.chat,
          purposeInstructions: meeting.purposeInstructions,
          transcript: meeting.transcript,
        })
        .from(meeting)
        .where(eq(meeting.id, source.id))
        .limit(1);
      return JSON.stringify({
        chat: row?.chat ?? [],
        purposeInstructions: row?.purposeInstructions ?? null,
        transcript: row?.transcript ?? [],
      }).slice(0, 6000);
    }
    const [row] = await db
      .select({
        messages: voiceCall.messages,
        transcript: voiceCall.transcript,
      })
      .from(voiceCall)
      .where(eq(voiceCall.id, source.id))
      .limit(1);
    return JSON.stringify({
      messages: row?.messages ?? [],
      transcript: row?.transcript ?? [],
    }).slice(0, 6000);
  } catch {
    return "";
  }
}

async function sourceKeyForMission(missionId: string): Promise<string | null> {
  const [row] = await db
    .select({ followupKey: interactionCommitment.followupKey })
    .from(interactionCommitment)
    .where(eq(interactionCommitment.missionId, missionId))
    .limit(1);
  return row?.followupKey ?? null;
}

async function userHasVerifiedAddress(
  userId: string,
  address: string
): Promise<boolean> {
  const [row] = await db
    .select({ id: contact.id })
    .from(contactIdentifier)
    .innerJoin(contact, eq(contact.id, contactIdentifier.contactId))
    .where(
      and(
        eq(contactIdentifier.userId, userId),
        eq(contactIdentifier.value, address.trim().toLowerCase()),
        eq(contact.verified, true),
        eq(contact.doNotContact, false)
      )
    )
    .limit(1);
  return Boolean(row);
}

async function loadPlan(sourceKey: string): Promise<FollowupPlan | null> {
  const [row] = await db
    .select({ plan: interactionFollowup.plan })
    .from(interactionFollowup)
    .where(eq(interactionFollowup.key, sourceKey))
    .limit(1);
  return (row?.plan as FollowupPlan | null) ?? null;
}

export async function decideFollowupSend(input: {
  missionId?: string | null;
  payload: FollowupSendPayload | Record<string, unknown>;
  untrustedContent?: string | null;
  userId: string;
}): Promise<FollowupSendDecision> {
  const payload = input.payload as FollowupSendPayload &
    Record<string, unknown>;
  const sourceKey =
    typeof payload.sourceKey === "string"
      ? payload.sourceKey
      : input.missionId
        ? ((await sourceKeyForMission(input.missionId)) ?? "")
        : "";
  const recipients = recipientsFromMailPayload({
    ...payload,
    input:
      payload.input && typeof payload.input === "object"
        ? payload.input
        : payload,
  });
  const contacts = sourceKey
    ? await listInteractionContacts(input.userId, sourceKey)
    : [];
  let verified = recipients.length > 0;
  if (verified && sourceKey) {
    verified = recipients.every((recipient) =>
      Boolean(resolveVerifiedRecipient(contacts, recipient.address))
    );
  } else if (verified) {
    for (const recipient of recipients) {
      // biome-ignore lint/performance/noAwaitInLoops: each recipient is checked against verified identifiers
      if (!(await userHasVerifiedAddress(input.userId, recipient.address))) {
        verified = false;
        break;
      }
    }
  }
  if (!verified) {
    return {
      allow: false,
      approvalMode: null,
      approvedBy: null,
      disposition: "owner_task",
      reason:
        "No verified contact matches this recipient, so nothing was sent.",
    };
  }

  for (const recipient of recipients) {
    if (!recipient.address.includes("@")) {
      continue;
    }
    // biome-ignore lint/performance/noAwaitInLoops: each recipient is checked against lead contact limits
    const [lead] = await db
      .select({ status: autopilotLead.status })
      .from(autopilotLead)
      .where(
        and(
          eq(autopilotLead.userId, input.userId),
          sql`lower(${autopilotLead.email}) = ${recipient.address.trim().toLowerCase()}`
        )
      )
      .limit(1);
    if (lead?.status === "do_not_contact") {
      return {
        allow: false,
        approvalMode: null,
        approvedBy: null,
        disposition: "owner_task",
        reason: "do not contact",
      };
    }
    const decision = await leadContactDecision(input.userId, recipient.address);
    if (decision && !decision.allowed) {
      return {
        allow: false,
        approvalMode: null,
        approvedBy: null,
        disposition: "ask",
        reason: decision.reason,
      };
    }
  }

  const plan = sourceKey ? await loadPlan(sourceKey) : null;
  if (plan && planLooksPrivate(plan)) {
    return {
      allow: false,
      approvalMode: null,
      approvedBy: null,
      disposition: "ask",
      reason:
        "This draft may contain private instructions, so the owner is asked.",
    };
  }
  if (
    followupHasNewFinancialOrLegalCommitment({
      body: typeof payload.body === "string" ? payload.body : "",
      plan,
    })
  ) {
    return {
      allow: false,
      approvalMode: null,
      approvedBy: null,
      disposition: "ask",
      reason:
        "This draft adds a financial or legal commitment that was not agreed, so the owner is asked.",
    };
  }

  if (!isDecisionsEnabled()) {
    return {
      allow: false,
      approvalMode: null,
      approvedBy: null,
      disposition: "ask",
      reason: "Ask the owner.",
    };
  }
  if (isDecisionsShadowMode()) {
    return {
      allow: false,
      approvalMode: await loadApprovalMode(input.userId),
      approvedBy: null,
      disposition: "ask",
      reason: "Shadow mode: logged, still asking the owner.",
    };
  }

  const approvalMode = await loadApprovalMode(input.userId);
  if (approvalMode === "always_ask") {
    return {
      allow: false,
      approvalMode,
      approvedBy: null,
      disposition: "ask",
      reason: "Ask the owner before sending a follow-up.",
    };
  }

  const untrusted =
    input.untrustedContent ??
    (sourceKey
      ? await interactionUntrustedText(sourceKey)
      : JSON.stringify(payload));
  const followupState = [
    `Channel: ${payload.channel ?? "email"}`,
    `Mailbox: ${payload.mailbox ?? payload.toolName ?? "unknown"}`,
    `Recipients: ${recipients.map((item) => item.address).join(", ")}`,
    `Verified contacts: ${verified ? "yes" : "no"}`,
    `Subject: ${payload.subject ?? ""}`,
    `Draft: ${payload.body ?? ""}`,
    `Agreed: ${agreedText(plan) || "(none)"}`,
    `Private instructions present: ${plan && planLooksPrivate(plan) ? "yes" : "no"}`,
    `New financial or legal commitment: ${
      followupHasNewFinancialOrLegalCommitment({
        body: typeof payload.body === "string" ? payload.body : "",
        plan,
      })
        ? "yes"
        : "no"
    }`,
  ].join("\n");

  const gate = await evaluateApprovalGate({
    action: "send_followup",
    approvalMode,
    followupState,
    name: payload.toolName ?? "GMAIL_SEND_EMAIL",
    payload,
    untrustedContent: untrusted,
    userId: input.userId,
    userRequest: agreedText(plan) || payload.subject || "Follow-up send",
  });

  if (!gate.autoApprove) {
    return {
      allow: false,
      approvalMode,
      approvedBy: null,
      disposition: "ask",
      reason: gate.reason,
    };
  }

  logDecision({
    kind: "approval",
    metadata: {
      approvalMode,
      followup: true,
      toolName: payload.toolName ?? null,
    },
    modelId: decisionModelId(),
    outcome: "auto_approve",
    userId: input.userId,
  });

  return {
    allow: true,
    approvalMode,
    approvedBy: "yed",
    disposition: "send",
    reason: gate.reason,
  };
}

export async function saveFollowupApprovalRecord(input: {
  approvedBy: "owner" | "yed";
  key: string;
  mode: ApprovalMode | null;
  reason: string;
}) {
  await db
    .update(interactionFollowup)
    .set({
      recapApprovalMode: input.mode,
      recapApprovalReason: input.reason.slice(0, 500),
      recapApprovedBy: input.approvedBy,
      updatedAt: new Date(),
    })
    .where(eq(interactionFollowup.key, input.key));
}

export async function saveApprovalProvenance(input: {
  approvalId: string;
  approvedBy: "owner" | "yed";
  mode: ApprovalMode | null;
  reason: string;
}) {
  await db
    .update(missionApproval)
    .set({
      approvalMode: input.mode,
      approvalReason: input.reason.slice(0, 500),
      approvedBy: input.approvedBy,
    })
    .where(eq(missionApproval.id, input.approvalId));
}
