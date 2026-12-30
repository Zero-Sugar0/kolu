type PartLike = {
  text?: string;
  toolCallId?: string;
  type?: string;
};

function toolCallIdOf(part: PartLike): string | null {
  return typeof part.toolCallId === "string" && part.toolCallId
    ? part.toolCallId
    : null;
}

function isStreamStatus(part: PartLike): boolean {
  return part.type === "data-streamStatus";
}

// An approval or questionnaire continuation reuses the waiting assistant
// message. The new run only carries the later parts, so the saved copy has to
// keep the earlier thoughts and tool calls and then add the new ones.
export function mergeContinuationParts<T extends PartLike>(
  prior: readonly T[],
  incoming: readonly T[]
): T[] {
  const next = prior.filter((part) => !isStreamStatus(part));
  for (const part of incoming) {
    if (isStreamStatus(part)) {
      continue;
    }
    const toolCallId = toolCallIdOf(part);
    if (toolCallId) {
      const index = next.findIndex(
        (candidate) => toolCallIdOf(candidate) === toolCallId
      );
      if (index >= 0) {
        next[index] = part;
        continue;
      }
    }
    next.push(part);
  }
  return next;
}

export function continuationMessageId(
  messages: readonly { id?: string; role?: string }[]
): string | undefined {
  for (const message of [...messages].reverse()) {
    if (message.role === "assistant" && message.id) {
      return message.id;
    }
  }
}

export function partsAfterToolCall(
  parts: readonly PartLike[],
  toolCallId: string
): boolean {
  const index = parts.findIndex((part) => part.toolCallId === toolCallId);
  if (index < 0) {
    return false;
  }
  return parts
    .slice(index + 1)
    .some(
      (part) =>
        part.type !== "data-streamStatus" &&
        part.type !== "data-continuationBase"
    );
}

export const CONTINUATION_BASE_PART = "data-continuationBase";

export function continuationBaseCount(
  parts: readonly { data?: { count?: unknown }; type?: string }[]
): number | null {
  for (const part of parts) {
    if (
      part.type === CONTINUATION_BASE_PART &&
      typeof part.data?.count === "number"
    ) {
      return part.data.count;
    }
  }
  return null;
}

export function partsBeforeContinuation<T extends { type?: string }>(
  parts: readonly T[]
): T[] {
  const count = continuationBaseCount(
    parts as readonly { data?: { count?: unknown }; type?: string }[]
  );
  const kept = parts.filter(
    (part) =>
      part.type !== "data-streamStatus" && part.type !== CONTINUATION_BASE_PART
  );
  if (count === null) {
    return kept;
  }
  return kept.slice(0, count);
}
