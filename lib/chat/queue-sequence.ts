export type QueueSequenceMessage = {
  id: string;
  role: "assistant" | "user";
  text: string;
};

export type QueuedFollowUp = {
  id: string;
  text: string;
};

// A message queued during a reply is not part of that reply. After the reply is
// stored, the queued message is appended once and answered by one new reply.
export function persistQueuedFollowUp({
  firstReply,
  firstUser,
  followUp,
  followUpReply,
  queuedDuringReply,
}: {
  firstReply: QueueSequenceMessage;
  firstUser: QueueSequenceMessage;
  followUp: QueuedFollowUp;
  followUpReply: QueueSequenceMessage;
  queuedDuringReply: boolean;
}): QueueSequenceMessage[] {
  const stored = [firstUser, firstReply];
  if (!queuedDuringReply) {
    return stored;
  }
  if (stored.some((message) => message.id === followUp.id)) {
    return stored;
  }
  stored.push({
    id: followUp.id,
    role: "user",
    text: followUp.text,
  });
  if (stored.some((message) => message.id === followUpReply.id)) {
    return stored;
  }
  stored.push(followUpReply);
  return stored;
}

export function queuedFollowUpIsStoredOnce(
  messages: readonly QueueSequenceMessage[],
  followUpText: string
): boolean {
  const users = messages.filter(
    (message) => message.role === "user" && message.text === followUpText
  );
  const assistants = messages.filter((message) => message.role === "assistant");
  const ids = new Set(assistants.map((message) => message.id));
  const texts = new Set(assistants.map((message) => message.text));
  const followUpIndex = messages.findIndex(
    (message) => message.role === "user" && message.text === followUpText
  );
  const replyAfterFollowUp = messages
    .slice(followUpIndex + 1)
    .some((message) => message.role === "assistant");
  return (
    users.length === 1 &&
    ids.size === assistants.length &&
    texts.size === assistants.length &&
    followUpIndex > 0 &&
    replyAfterFollowUp
  );
}
