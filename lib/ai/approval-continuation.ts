import { partsAfterToolCall } from "@/lib/ai/continuation-parts";

type ContinuationPart = {
  approval?: { approved?: boolean };
  state?: string;
  text?: string;
  toolCallId?: string;
  type?: string;
};

type ContinuationMessage = {
  id?: string;
  parts?: ContinuationPart[];
  role?: string;
};

const TERMINAL_TOOL_STATES = new Set([
  "output-available",
  "output-denied",
  "output-error",
]);

const DECIDED_APPROVAL_STATES = new Set([
  "approval-responded",
  "output-available",
  "output-denied",
  "output-error",
]);

function toolCallIdOf(part: ContinuationPart): string | null {
  return typeof part.toolCallId === "string" && part.toolCallId
    ? part.toolCallId
    : null;
}

function isAnsweredQuestionnaire(part: ContinuationPart): boolean {
  return (
    part.type === "tool-askQuestionnaire" && part.state === "output-available"
  );
}

function isDecidedApproval(part: ContinuationPart): boolean {
  return (
    typeof part.state === "string" && DECIDED_APPROVAL_STATES.has(part.state)
  );
}

export function incomingContinuationIds(
  messages: readonly ContinuationMessage[]
): string[] {
  const ids = new Set<string>();
  for (const message of messages) {
    for (const part of message.parts ?? []) {
      const toolCallId = toolCallIdOf(part);
      if (!toolCallId) {
        continue;
      }
      if (isDecidedApproval(part) || isAnsweredQuestionnaire(part)) {
        ids.add(toolCallId);
      }
    }
  }
  return [...ids];
}

function latestPartForToolCall(
  messages: readonly ContinuationMessage[],
  toolCallId: string
): { messageIndex: number; part: ContinuationPart } | null {
  let found: { messageIndex: number; part: ContinuationPart } | null = null;
  for (const [messageIndex, message] of messages.entries()) {
    for (const part of message.parts ?? []) {
      if (toolCallIdOf(part) === toolCallId) {
        found = { messageIndex, part };
      }
    }
  }
  return found;
}

function hasLaterAssistantMessage(
  messages: readonly ContinuationMessage[],
  messageIndex: number
): boolean {
  return messages
    .slice(messageIndex + 1)
    .some((message) => message.role === "assistant");
}

function continuationIdAlreadyPersisted(
  savedMessages: readonly ContinuationMessage[],
  toolCallId: string
): boolean {
  const latest = latestPartForToolCall(savedMessages, toolCallId);
  if (!latest) {
    return false;
  }
  const laterOnSameMessage = partsAfterToolCall(
    savedMessages[latest.messageIndex]?.parts ?? [],
    toolCallId
  );
  // Questionnaire answers are saved as output-available before the model
  // continues. That state alone does not mean the continuation already ran.
  if (isAnsweredQuestionnaire(latest.part)) {
    return (
      hasLaterAssistantMessage(savedMessages, latest.messageIndex) ||
      laterOnSameMessage
    );
  }
  if (
    typeof latest.part.state === "string" &&
    TERMINAL_TOOL_STATES.has(latest.part.state)
  ) {
    return true;
  }
  // The decided approval is saved before the continuation run. A later
  // assistant reply, or later parts on the same message, means that run
  // already finished and was stored.
  return (
    isDecidedApproval(latest.part) &&
    (hasLaterAssistantMessage(savedMessages, latest.messageIndex) ||
      laterOnSameMessage)
  );
}

// A repeated approval or questionnaire continuation must not run the tool or
// the model again after that call has already been stored.
export function continuationAlreadyPersisted({
  incomingMessages,
  savedMessages,
}: {
  incomingMessages: readonly ContinuationMessage[];
  savedMessages: readonly ContinuationMessage[];
}): boolean {
  const ids = incomingContinuationIds(incomingMessages);
  if (ids.length === 0) {
    return false;
  }
  return ids.every((toolCallId) =>
    continuationIdAlreadyPersisted(savedMessages, toolCallId)
  );
}

export function lastAssistantMessageId(
  messages: readonly ContinuationMessage[]
): string | undefined {
  for (const message of [...messages].reverse()) {
    if (message.role === "assistant" && message.id) {
      return message.id;
    }
  }
}
