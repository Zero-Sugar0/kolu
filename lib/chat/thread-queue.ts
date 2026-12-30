export type ThreadQueueItem = {
  id: string;
  text: string;
};

export type ThreadSplit = {
  messageId: string;
  partCount: number;
};

export type ThreadRow<TMessage> =
  | { kind: "message"; message: TMessage }
  | { kind: "queue"; item: ThreadQueueItem }
  | {
      kind: "continuation";
      message: TMessage;
      parts: unknown[];
    };

type MessageLike = {
  id: string;
  parts?: unknown[];
  role?: string;
};

// Queued or steered messages sit in the thread as soon as they are sent. The
// assistant reply that was already running keeps its earlier parts above them,
// and later parts render in a continuation bubble below.
export function threadRows<TMessage extends MessageLike>(
  messages: readonly TMessage[],
  queue: readonly ThreadQueueItem[],
  split: ThreadSplit | null
): ThreadRow<TMessage>[] {
  if (queue.length === 0 || !split) {
    return messages.map((message) => ({ kind: "message", message }));
  }

  const rows: ThreadRow<TMessage>[] = [];
  for (const message of messages) {
    if (message.id !== split.messageId) {
      rows.push({ kind: "message", message });
      continue;
    }
    const parts = Array.isArray(message.parts) ? message.parts : [];
    rows.push({
      kind: "message",
      message: { ...message, parts: parts.slice(0, split.partCount) },
    });
    for (const item of queue) {
      rows.push({ item, kind: "queue" });
    }
    const later = parts.slice(split.partCount);
    if (later.length > 0) {
      rows.push({ kind: "continuation", message, parts: later });
    }
  }

  const splitShown = messages.some((message) => message.id === split.messageId);
  if (!splitShown) {
    for (const item of queue) {
      rows.push({ item, kind: "queue" });
    }
  }
  return rows;
}
