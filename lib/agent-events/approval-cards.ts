// Approvals that an event run queued, shown as cards in the chat the event
// reports to. A card reads the approval live, so it matches the Missions page.

export type StandaloneApproval = {
  id: string;
  missionId: string | null;
  payload: unknown;
  summary: string;
};

export function isEventApproval(
  approval: StandaloneApproval,
  chatId: string
): boolean {
  if (approval.missionId) {
    return false;
  }
  const payload = approval.payload as {
    chatId?: unknown;
    toolName?: unknown;
  } | null;
  return payload?.chatId === chatId && typeof payload.toolName === "string";
}

// Message parts that the chat's approval card already renders (the same shape
// as an approvalRequest tool result).
export function eventApprovalParts(
  approvals: StandaloneApproval[]
): Record<string, unknown>[] {
  return approvals.map((approval) => ({
    input: { summary: approval.summary },
    output: { approvalId: approval.id, status: "pending" },
    state: "output-available",
    toolCallId: approval.id,
    type: "tool-approvalRequest",
  }));
}
