import { evaluateApprovalGate } from "@/lib/decisions/approval-gate";
import { loadApprovalMode } from "@/lib/decisions/approval-mode";
import { actionNeedsApprovalMode } from "@/lib/decisions/approval-policy";
import { isDecisionsEnabled } from "@/lib/decisions/config";
import { shouldHoldForSafety } from "@/lib/decisions/enforce";
import { resolveUserRequest } from "@/lib/decisions/request-context";
import type { MissionAction } from "@/lib/missions/rules";
import { classifyBackgroundToolAsync } from "@/lib/policy/classify";

export { actionNeedsApprovalMode } from "@/lib/decisions/approval-policy";

// Single source of truth for the three approval modes. When decisions are off,
// callers keep their previous policy and this returns ask=false only for the
// legacy chat tools handled elsewhere.
export async function unifiedApprovalDecision(input: {
  action?: MissionAction | string | null;
  chatId?: string | null;
  holdExternalSends?: boolean;
  missionId?: string | null;
  name: string;
  payload?: unknown;
  untrustedContent?: string | null;
  userId: string;
  userRequest?: string | null;
}): Promise<{ allow: boolean; reason: string }> {
  if (input.name === "forgetMemory" || input.name === "deleteMemoryFile") {
    return { allow: false, reason: "Memory deletion always asks the owner." };
  }

  const hinted = await classifyBackgroundToolAsync(input.name, input.payload);
  const composioName =
    /^[A-Z0-9_]+$/.test(input.name) ||
    /MULTI_EXECUTE|EXECUTE_TOOL|BATCH/i.test(input.name);
  const action = composioName
    ? hinted
    : ((input.action as MissionAction | undefined) ?? hinted);
  const userRequest = await resolveUserRequest({
    chatId: input.chatId,
    userRequest: input.userRequest,
  });

  const payloadRecord =
    input.payload && typeof input.payload === "object"
      ? (input.payload as {
          followupRecap?: unknown;
          sourceKey?: unknown;
        })
      : null;
  const followupSend =
    payloadRecord?.followupRecap === true ||
    (typeof payloadRecord?.sourceKey === "string" &&
      /^(meeting|call):/.test(payloadRecord.sourceKey)) ||
    (Boolean(input.missionId) &&
      input.holdExternalSends === true &&
      (input.action === "send_followup" || input.action === "send_outreach"));
  if (followupSend) {
    const { decideFollowupSend } = await import("@/lib/followups/approval");
    const decision = await decideFollowupSend({
      missionId: input.missionId,
      payload: (input.payload ?? {}) as Record<string, unknown>,
      untrustedContent: input.untrustedContent,
      userId: input.userId,
    });
    return { allow: decision.allow, reason: decision.reason };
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
          reason:
            "Not a payment, deletion, call, meeting join, or outbound send.",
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
