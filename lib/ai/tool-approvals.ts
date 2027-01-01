import { chuskyApprovalRules } from "@/lib/ai/tools/chuskybrowser/approval-rules";

type ApprovalDecision = "user-approval" | "approved";

// How long an answer to a chat approval still counts. A call placed much later than the
// owner's yes would no longer match what they approved.
const MINUTE_MS = 60 * 1000;
export const APPROVAL_WINDOW_MS: Record<string, number> = {
  callPlace: 30 * MINUTE_MS,
};

export function isApprovalExpired(
  toolName: string,
  requestedAt: Date,
  now = Date.now()
): boolean {
  const windowMs = APPROVAL_WINDOW_MS[toolName];
  if (windowMs === undefined) {
    return false;
  }
  return now - requestedAt.getTime() > windowMs;
}

// Tools that wait for the owner's yes in chat before they run. The card shows the
// exact input, so the owner approves the specific call, number and message.
// Background runs have no one to answer, so these are denied there.
export const toolApprovalRules: Record<
  string,
  (input: Record<string, unknown>) => ApprovalDecision
> = {
  ...chuskyApprovalRules,
  // Removing a calendar event, deleting a sandbox or its files, and speaking in a
  // live meeting all need the owner's yes in chat.
  calendarCancel: () => "user-approval",
  callPlace: () => "user-approval",
  // Making a contact verified lets yed send to them, so the owner decides.
  contactSet: (input) =>
    input.verified === true ? "user-approval" : "approved",
  deleteMemoryFile: () => "user-approval",
  forgetMemory: () => "user-approval",
  meetingSendChat: () => "user-approval",
  sandboxDelete: () => "user-approval",
  sandboxDeleteFile: () => "user-approval",
};
