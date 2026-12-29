import { evaluateApprovalGate } from "@/lib/decisions/approval-gate";
import { loadApprovalMode } from "@/lib/decisions/approval-mode";
import { isDecisionsEnabled } from "@/lib/decisions/config";
import { shouldHoldForSafety } from "@/lib/decisions/enforce";
import { resolveUserRequest } from "@/lib/decisions/request-context";
import type { MissionAction } from "@/lib/missions/rules";
import { classifyBackgroundTool } from "@/lib/policy/classify";

const APPROVAL_ACTIONS = new Set<MissionAction>([
  "delete",
  "join_meeting",
  "pay",
  "place_call",
]);

export function actionNeedsApprovalMode(action: MissionAction): boolean {
  return APPROVAL_ACTIONS.has(action);
}

// Single source of truth for the three approval modes. When decisions are off,
// callers keep their previous policy and this returns ask=false only for the
// legacy chat tools handled elsewhere.
export async function unifiedApprovalDecision(input: {
  action?: MissionAction | string | null;
  chatId?: string | null;
  missionId?: string | null;
  name: string;
  payload?: unknown;
  untrustedContent?: string | null;
  userId: string;
  userRequest?: string | null;
}): Promise<{ allow: boolean; reason: string }> {
  const action =
    (input.action as MissionAction | undefined) ??
    classifyBackgroundTool(input.name, input.payload);
  const userRequest = await resolveUserRequest({
    chatId: input.chatId,
    userRequest: input.userRequest,
  });

  const payload =
    input.payload && typeof input.payload === "object"
      ? (input.payload as { followupRecap?: unknown; sourceKind?: unknown })
      : null;
  if (payload?.followupRecap === true) {
    const { loadAutoSendRecap } = await import("@/lib/followups/settings");
    const autoSend = await loadAutoSendRecap(input.userId);
    if (!autoSend || payload.sourceKind === "call") {
      return {
        allow: false,
        reason: "Ask the owner before sending a follow-up recap.",
      };
    }
  }

  if (!actionNeedsApprovalMode(action)) {
    const held = await shouldHoldForSafety({
      action,
      chatId: input.chatId,
      missionId: input.missionId,
      name: input.name,
      payload: input.payload,
      untrustedContent: input.untrustedContent,
      userId: input.userId,
      userRequest,
    });
    return held
      ? { allow: false, reason: "Prompt-injection guard held this action." }
      : {
          allow: true,
          reason: "Not a payment, deletion, call, or meeting join.",
        };
  }

  if (!isDecisionsEnabled()) {
    return { allow: false, reason: "Ask the owner." };
  }

  const held = await shouldHoldForSafety({
    action,
    chatId: input.chatId,
    missionId: input.missionId,
    name: input.name,
    payload: input.payload,
    untrustedContent: input.untrustedContent,
    userId: input.userId,
    userRequest,
  });
  if (held) {
    return { allow: false, reason: "Prompt-injection guard held this action." };
  }

  const approvalMode = await loadApprovalMode(input.userId);
  const gate = await evaluateApprovalGate({
    action,
    approvalMode,
    chatId: input.chatId,
    missionId: input.missionId,
    name: input.name,
    payload: input.payload,
    untrustedContent:
      input.untrustedContent ?? JSON.stringify(input.payload ?? {}),
    userId: input.userId,
    userRequest,
  });
  return { allow: gate.autoApprove, reason: gate.reason };
}
