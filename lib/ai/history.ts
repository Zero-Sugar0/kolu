import type { ChatMessage } from "@/lib/types";

// Roughly 75,000 tokens of conversation, leaving room for the system prompt and
// the reply on every model in the picker. The chat on screen keeps everything;
// only what is sent to the model is limited.
export const HISTORY_BUDGET_CHARS = 300_000;

// A file part's bytes are counted as a fixed cost. Images are sent to the model
// as tokens, not as their full base64 text.
const FILE_PART_CHARS = 4000;

function partSize(part: ChatMessage["parts"][number]) {
  return part.type === "file" ? FILE_PART_CHARS : JSON.stringify(part).length;
}

export function messageSize(message: ChatMessage) {
  return message.parts.reduce((total, part) => total + partSize(part), 0);
}

// Keeps the newest messages that fit the budget. Whole messages are dropped, so
// a tool call and its result are never split. The model starts on a user turn.
export function trimHistory(
  messages: ChatMessage[],
  budget = HISTORY_BUDGET_CHARS
): ChatMessage[] {
  let total = 0;
  let start = messages.length;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const size = messageSize(messages[index]);
    if (total + size > budget && start < messages.length) {
      break;
    }
    total += size;
    start = index;
  }
  while (start < messages.length && messages[start].role !== "user") {
    start += 1;
  }
  return messages.slice(start);
}

export function historyMessageText(message: ChatMessage): string {
  return message.parts
    .flatMap((part) => {
      if (
        part.type === "text" &&
        "text" in part &&
        typeof part.text === "string"
      ) {
        return [part.text];
      }
      if (part.type.startsWith("tool-") || part.type === "dynamic-tool") {
        const toolName =
          "toolName" in part && typeof part.toolName === "string"
            ? part.toolName
            : part.type.replace(/^tool-/, "");
        const output =
          "output" in part && part.output !== undefined
            ? JSON.stringify(part.output).slice(0, 240)
            : "";
        return [`${toolName}${output ? ` ${output}` : ""}`];
      }
      return [];
    })
    .join(" ")
    .trim();
}

export function droppedHistory(
  messages: ChatMessage[],
  budget = HISTORY_BUDGET_CHARS
): ChatMessage[] {
  const kept = trimHistory(messages, budget);
  if (kept.length === messages.length) {
    return [];
  }
  const [firstKept] = kept;
  if (!firstKept) {
    return messages;
  }
  const index = messages.findIndex((message) => message.id === firstKept.id);
  return index <= 0 ? [] : messages.slice(0, index);
}
