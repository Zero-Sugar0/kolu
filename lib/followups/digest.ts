import { loopStageLabel } from "@/lib/followups/chase-rules";
import type { FollowupOutcome, FollowupPlan } from "@/lib/followups/plan";
import { OWNER_NOTICE_MAX_CHARS } from "@/lib/owner/notice-rules";

// One owner digest per finished meeting or call. Pure, so the wording can be tested.

export function followupDigestText(input: {
  commitments: {
    assignee: string | null;
    assigneeType: string;
    description: string;
    dueAt: string | null;
  }[];
  decisions: string[];
  key: string;
  label: string;
  link: string;
  outcome: FollowupOutcome | null;
  reason?: string | null;
  recapApprovalMode?: string | null;
  recapApprovalReason?: string | null;
  recapApprovedBy?: string | null;
  lastReplySummary?: string | null;
  loopStage?: string | null;
  recapStatus?: string | null;
  summary: string | null;
  unresolved?: string[];
  needsVerifiedEmail?: boolean;
}): string {
  const result = input.outcome?.result ?? "unknown";
  const stageLabel = loopStageLabel(input.loopStage);
  const lines = [
    `${input.label} follow-up.`,
    input.summary,
    `Goal: ${result.replaceAll("_", " ")}.`,
    input.decisions.length > 0
      ? `Decisions: ${input.decisions.slice(0, 4).join("; ")}.`
      : null,
    input.commitments.length > 0
      ? `Who owns what: ${input.commitments
          .slice(0, 5)
          .map((item) => {
            const who = item.assignee || item.assigneeType;
            const when = item.dueAt ? ` by ${item.dueAt.slice(0, 10)}` : "";
            return `${item.description} (${who}${when})`;
          })
          .join("; ")}.`
      : null,
    input.recapStatus
      ? `Recap: ${input.recapStatus.replaceAll("_", " ")}.`
      : null,
    input.recapApprovedBy
      ? `Approved by ${
          input.recapApprovedBy === "yed"
            ? `Yed (${input.recapApprovalMode ?? "approval mode"})`
            : "the owner"
        }${input.recapApprovalReason ? `: ${input.recapApprovalReason}` : ""}.`
      : null,
    input.unresolved && input.unresolved.length > 0
      ? `No verified contact: ${input.unresolved.join(", ")}. Confirm an address in Follow-ups before anyone is messaged.`
      : null,
    input.needsVerifiedEmail
      ? "This call contact has a phone number only. Confirm a verified email in Follow-ups to send the recap."
      : null,
    stageLabel ? `Stage: ${stageLabel}.` : null,
    input.lastReplySummary ? `Reply: ${input.lastReplySummary}` : null,
    input.reason,
    `Open Follow-ups: ${input.link}`,
  ].filter((line): line is string => Boolean(line?.trim()));
  return lines.join(" ").slice(0, OWNER_NOTICE_MAX_CHARS);
}

export function followupDigestPath(key: string): string {
  return `/workbook?tab=followups&item=${encodeURIComponent(key)}`;
}

export function digestFromPlan(input: {
  key: string;
  label: string;
  link: string;
  plan: FollowupPlan;
  recapApprovalMode?: string | null;
  recapApprovalReason?: string | null;
  recapApprovedBy?: string | null;
  recapStatus?: string | null;
  unresolved?: string[];
  needsVerifiedEmail?: boolean;
}): string {
  return followupDigestText({
    commitments: input.plan.commitments.map((item) => ({
      assignee: item.assignee,
      assigneeType: item.assigneeType,
      description: item.description,
      dueAt: item.dueAt,
    })),
    decisions: input.plan.decisions,
    key: input.key,
    label: input.label,
    link: input.link,
    needsVerifiedEmail: input.needsVerifiedEmail,
    outcome: input.plan.outcome,
    recapApprovalMode: input.recapApprovalMode,
    recapApprovalReason: input.recapApprovalReason,
    recapApprovedBy: input.recapApprovedBy,
    recapStatus: input.recapStatus,
    summary: input.plan.summary,
    unresolved: input.unresolved,
  });
}
