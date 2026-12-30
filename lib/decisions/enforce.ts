import "server-only";

import { evaluateApprovalGate } from "@/lib/decisions/approval-gate";
import { loadApprovalMode } from "@/lib/decisions/approval-mode";
import { isOutboundSendAction } from "@/lib/decisions/approval-policy";
import { isDecisionsEnabled } from "@/lib/decisions/config";
import { checkSafety } from "@/lib/decisions/safety-guard";
import type { MissionAction } from "@/lib/missions/rules";
import { classifyBackgroundTool } from "@/lib/policy/classify";

export type EnforceContext = {
  action?: MissionAction | string | null;
  chatId?: string | null;
  missionId?: string | null;
  name: string;
  payload?: unknown;
  untrustedContent?: string | null;
  userId: string;
  userRequest?: string | null;
};

// Returns true when the existing policy said queue, but the owner's approval
// mode lets this action run. Decisions off, always_ask, shadow mode, critical
// actions, and uncertain Jev scores all keep the queue.
export async function shouldAutoApproveQueuedAction(
  context: EnforceContext
): Promise<boolean> {
  if (!isDecisionsEnabled()) {
    return false;
  }
  const approvalMode = await loadApprovalMode(context.userId);
  if (approvalMode === "always_ask") {
    return false;
  }
  const gate = await evaluateApprovalGate({
    action: context.action,
    approvalMode,
    chatId: context.chatId,
    missionId: context.missionId,
    name: context.name,
    payload: context.payload,
    untrustedContent: context.untrustedContent,
    userId: context.userId,
    userRequest: context.userRequest,
  });
  return gate.autoApprove;
}

function resolvedAction(context: EnforceContext): MissionAction | string {
  return (
    context.action ?? classifyBackgroundTool(context.name, context.payload)
  );
}

// When decisions are on, a high-confidence injection on the tool payload stops
// an otherwise automatic run and falls back to asking the owner. An uncertain
// check also holds an outbound send, so a downed guard cannot release a message.
export async function shouldHoldForSafety(
  context: EnforceContext
): Promise<boolean> {
  if (!isDecisionsEnabled()) {
    return false;
  }
  const text = [
    context.untrustedContent,
    context.userRequest,
    JSON.stringify(context.payload ?? {}),
  ]
    .filter((part): part is string => Boolean(part && String(part).trim()))
    .join("\n");
  const safety = await checkSafety(text, context);
  if (safety.blocked) {
    return true;
  }
  return safety.uncertain && isOutboundSendAction(resolvedAction(context));
}
