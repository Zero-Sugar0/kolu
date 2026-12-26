type PartLike = {
  output?: unknown;
  state?: string;
  toolCallId?: string;
  type: string;
};

type MessageLike = {
  id?: string;
  parts: PartLike[];
};

function answeredQuestionnaire(part: PartLike): boolean {
  return (
    part.type === "tool-askQuestionnaire" &&
    part.state === "output-available" &&
    Array.isArray((part.output as { answers?: unknown } | undefined)?.answers)
  );
}

// The chat continuation sends the answered questionnaire from the browser.
// The saved copy is still waiting for an answer, so copy the answers across
// before the next model turn and before the reply is written back.
export function mergeQuestionnaireAnswers<T extends MessageLike>(
  saved: T[],
  incoming: MessageLike[]
): T[] {
  const answers = new Map<string, PartLike>();
  for (const message of incoming) {
    for (const part of message.parts) {
      if (answeredQuestionnaire(part) && part.toolCallId) {
        answers.set(part.toolCallId, part);
      }
    }
  }
  if (answers.size === 0) {
    return saved;
  }
  return saved.map((message) => ({
    ...message,
    parts: message.parts.map((part) => {
      if (
        part.type !== "tool-askQuestionnaire" ||
        !part.toolCallId ||
        !answers.has(part.toolCallId)
      ) {
        return part;
      }
      const answered = answers.get(part.toolCallId);
      return answered ? { ...part, ...answered } : part;
    }),
  }));
}
