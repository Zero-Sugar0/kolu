// The approval card a channel shows, and the button ids it carries. Pure, so the card and the decision
// rules are tested without a channel. A button press is decided by the same path as the chat and the
// Missions page: the decision is recorded once, and the owner must be the person who pressed the button.

export type ApprovalDecision = "approved" | "rejected";

const ACTION_PREFIX = "approval";
const ACTION_PATTERN = /^approval:(approve|reject):([A-Za-z0-9_-]{1,64})$/;

export function approvalActionId(
  decision: ApprovalDecision,
  approvalId: string
): string {
  return `${ACTION_PREFIX}:${decision === "approved" ? "approve" : "reject"}:${approvalId}`;
}

// Reads a button id back to its decision and approval, or null for any other button.
export function parseApprovalAction(
  actionId: string
): { approvalId: string; decision: ApprovalDecision } | null {
  const match = ACTION_PATTERN.exec(actionId);
  if (!match) {
    return null;
  }
  return {
    approvalId: match[2],
    decision: match[1] === "approve" ? "approved" : "rejected",
  };
}

// Only the owner of the approval can decide it from a channel, and only from the channel they linked.
export function canDecideFromChannel(
  linkedUserId: string | null,
  approvalOwnerId: string
): boolean {
  return linkedUserId !== null && linkedUserId === approvalOwnerId;
}

// The reply posted in the channel after a button press.
export function decisionReply(
  result:
    | {
        kind: "decided";
        decision: ApprovalDecision;
        carriedOut?: boolean;
        note?: string;
      }
    | { kind: "already-decided"; status: string }
    | { kind: "not-found" }
    | { kind: "not-owner" }
): string {
  if (result.kind === "decided") {
    const verb = result.decision === "approved" ? "Approved." : "Declined.";
    const outcome =
      result.carriedOut === undefined
        ? ""
        : result.carriedOut
          ? " Carried out."
          : result.note?.includes("added a task")
            ? " Added a task for you to send it."
            : " Not carried out.";
    const note =
      result.note && !result.note.startsWith("Approved, added a task")
        ? ` ${result.note}`
        : "";
    return `${verb}${outcome}${note}`;
  }
  if (result.kind === "already-decided") {
    return `This approval was already decided (${result.status}).`;
  }
  if (result.kind === "not-found") {
    return "This approval no longer exists.";
  }
  return "Only the account owner can decide this approval.";
}
