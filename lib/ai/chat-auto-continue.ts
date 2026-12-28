import { shouldContinueAfterQuestionnaire } from "@/lib/ai/questionnaire-continue";

export type ChatAutoContinuePart = {
  approval?: { approved?: boolean; id?: string };
  output?: unknown;
  state?: string;
  text?: string;
  toolCallId?: string;
  type: string;
};

export type ChatAutoContinueMessage = {
  parts?: ChatAutoContinuePart[];
  role?: string;
};

const TERMINAL_TOOL_STATES = new Set([
  "output-available",
  "output-denied",
  "output-error",
]);

// The SDK applies a continuation stream to the last assistant message. Durable
// runs open with start-step, so a finished approval stays in an earlier step.
export function lastStepParts(
  parts: readonly ChatAutoContinuePart[]
): ChatAutoContinuePart[] {
  const lastStepStartIndex = parts.reduce(
    (lastIndex, part, index) =>
      part.type === "step-start" ? index : lastIndex,
    -1
  );
  return parts.slice(lastStepStartIndex + 1);
}

export function approvalContinuationKey(
  part: ChatAutoContinuePart
): string | null {
  if (typeof part.approval?.id === "string" && part.approval.id) {
    return part.approval.id;
  }
  if (typeof part.toolCallId === "string" && part.toolCallId) {
    return part.toolCallId;
  }
  return null;
}

// Approvals continue the turn. Denials stay put: the owner already stopped
// the call, and the current chat path does not auto-submit a no.
export function shouldContinueAfterApproval(
  part: ChatAutoContinuePart
): boolean {
  return (
    part.state === "approval-responded" && part.approval?.approved === true
  );
}

function messageHasTerminalToolOutput(
  parts: readonly ChatAutoContinuePart[],
  toolCallId: string
): boolean {
  return parts.some(
    (part) =>
      part.toolCallId === toolCallId &&
      typeof part.state === "string" &&
      TERMINAL_TOOL_STATES.has(part.state)
  );
}

function claimContinuation(
  continued: Set<string>,
  key: string | null
): boolean {
  if (!key || continued.has(key)) {
    return false;
  }
  continued.add(key);
  return true;
}

// True once for a new questionnaire answer or approved tool in the last step.
// A leftover approval-responded part from an earlier step never retriggers.
export function shouldSendChatAutomatically({
  continuedApprovals,
  continuedQuestionnaires,
  messages,
}: {
  continuedApprovals: Set<string>;
  continuedQuestionnaires: Set<string>;
  messages: readonly ChatAutoContinueMessage[];
}): boolean {
  const lastMessage = messages.at(-1);
  if (lastMessage?.role !== "assistant" || !lastMessage.parts) {
    return false;
  }

  const stepParts = lastStepParts(lastMessage.parts);

  for (const part of stepParts) {
    if (!shouldContinueAfterQuestionnaire(part)) {
      continue;
    }
    if (claimContinuation(continuedQuestionnaires, part.toolCallId ?? null)) {
      return true;
    }
  }

  for (const part of stepParts) {
    if (!shouldContinueAfterApproval(part)) {
      continue;
    }
    if (
      part.toolCallId &&
      messageHasTerminalToolOutput(lastMessage.parts, part.toolCallId)
    ) {
      const key = approvalContinuationKey(part);
      if (key) {
        continuedApprovals.add(key);
      }
      continue;
    }
    if (claimContinuation(continuedApprovals, approvalContinuationKey(part))) {
      return true;
    }
  }

  return false;
}
