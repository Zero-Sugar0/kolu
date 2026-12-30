export type ThreadQueueItem = {
  id: string;
  text: string;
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

// A message sent while a reply is running waits for that reply to finish. It is
// drawn in the thread under the reply that is still running, and it is sent once
// as its own turn afterwards. The running reply is not split, and the queued
// text is not injected into that turn.
export function threadRows<TMessage extends MessageLike>(
  messages: readonly TMessage[],
  queue: readonly ThreadQueueItem[]
): ThreadRow<TMessage>[] {
  const rows: ThreadRow<TMessage>[] = messages.map((message) => ({
    kind: "message",
    message,
  }));
  for (const item of queue) {
    rows.push({ item, kind: "queue" });
  }
  return rows;
}
