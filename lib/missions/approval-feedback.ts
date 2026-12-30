// Pure helpers for mission approvals: permission-only grants, decision
// events, and the cycle prompt. No server-only imports, so tests can run them.

export const APPROVAL_DECISION_INSTRUCTION =
  "An approved permission request authorizes exactly what its summary describes, within its caps, so act on it now and do not request it again. A rejected or expired permission request must not be retried.";

const DECIDED_STATUSES = new Set([
  "approved",
  "rejected",
  "expired",
  "sending",
  "sent",
  "failed",
  "unknown",
]);

const SUMMARY_LIMIT = 180;
const EVENT_LIMIT = 240;
const PROMPT_TEXT_LIMIT = 400;

export type ApprovalDecisionRecord = {
  decidedAt?: Date | string | null;
  decisionNote?: string | null;
  id: string;
  reason?: string | null;
  status: string;
  summary: string;
};

export function isPermissionOnlyApproval(payload: unknown): boolean {
  if (!payload || typeof payload !== "object") {
    return true;
  }
  const { toolName } = payload as { toolName?: unknown };
  return typeof toolName !== "string" || toolName.trim() === "";
}

const EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const LONG_SECRET = /\b(?:\d[ -]*?){13,19}\b/g;

// Shorten a decided approval for a review prompt. Recipient emails and long
// digit runs are removed so a decision summary cannot leak a message body.
export function redactApprovalText(text: string, limit = 160): string {
  const redacted = text
    .replace(EMAIL, "[email]")
    .replace(LONG_SECRET, "[number]")
    .replace(/\s+/g, " ")
    .trim();
  return truncateApprovalText(redacted, limit);
}

export function truncateApprovalText(text: string, limit: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= limit) {
    return trimmed;
  }
  return `${trimmed.slice(0, Math.max(0, limit - 1)).trimEnd()}…`;
}

function isoTime(value: Date | string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
}

export function approvalDecisionEventSummary(input: {
  decision: string;
  note?: string | null;
  summary?: string | null;
}): string {
  const summary = input.summary
    ? truncateApprovalText(input.summary, SUMMARY_LIMIT)
    : "";
  const note = input.note?.trim() ?? "";
  const lead = note || `${input.decision} by the owner.`;
  if (!summary) {
    return truncateApprovalText(lead, EVENT_LIMIT);
  }
  return truncateApprovalText(`${lead} ${summary}`, EVENT_LIMIT);
}

export function isDecidedApprovalStatus(status: string): boolean {
  return DECIDED_STATUSES.has(status);
}

export function describeDecidedApprovals(
  approvals: ApprovalDecisionRecord[]
): string {
  const decided = approvals.filter((approval) =>
    isDecidedApprovalStatus(approval.status)
  );
  if (decided.length === 0) {
    return "";
  }
  return decided
    .map((approval) => {
      const decidedAt = isoTime(approval.decidedAt) ?? "unknown time";
      const summary = truncateApprovalText(approval.summary, PROMPT_TEXT_LIMIT);
      const reason = approval.reason
        ? truncateApprovalText(approval.reason, PROMPT_TEXT_LIMIT)
        : "";
      const note = approval.decisionNote?.trim()
        ? truncateApprovalText(approval.decisionNote, PROMPT_TEXT_LIMIT)
        : "(none)";
      const reasonPart = reason ? ` Reason: ${reason}` : "";
      return `- ${approval.id} ${approval.status} at ${decidedAt}. Summary: ${summary}.${reasonPart} Note: ${note}`;
    })
    .join("\n");
}
