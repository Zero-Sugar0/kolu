import type { ModelMessage } from "ai";

// Deepgram calls the think endpoint with OpenAI Chat Completions requests and
// reads OpenAI-style server-sent events back. These helpers keep that format in
// one place.
export const SSE_DONE = "data: [DONE]\n\n";

export function chatChunk(
  id: string,
  model: string,
  content: string | null,
  finish: "stop" | null
): string {
  const delta = content ? { content, role: "assistant" } : {};
  const body = {
    choices: [{ delta, finish_reason: finish, index: 0 }],
    created: Math.floor(Date.now() / 1000),
    id,
    model,
    object: "chat.completion.chunk",
  };
  return `data: ${JSON.stringify(body)}\n\n`;
}

export function chatCompletion(id: string, model: string, content: string) {
  return {
    choices: [
      {
        finish_reason: "stop",
        index: 0,
        message: { content, role: "assistant" },
      },
    ],
    created: Math.floor(Date.now() / 1000),
    id,
    model,
    object: "chat.completion",
  };
}

function textOf(content: unknown): string {
  if (typeof content === "string") {
    return content;
  }
  if (Array.isArray(content)) {
    return content
      .map((part) =>
        part && typeof part === "object" && "text" in part
          ? String((part as { text: unknown }).text)
          : ""
      )
      .join("");
  }
  return "";
}

// Keeps only the plain conversation turns; anything else is dropped.
export function toModelMessages(messages: unknown): ModelMessage[] {
  if (!Array.isArray(messages)) {
    return [];
  }
  const out: ModelMessage[] = [];
  for (const item of messages) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const { content, role } = item as { content: unknown; role: unknown };
    const text = textOf(content).trim();
    if (!text) {
      continue;
    }
    if (role === "system") {
      out.push({ content: text, role: "system" });
    } else if (role === "user") {
      out.push({ content: text, role: "user" });
    } else if (role === "assistant") {
      out.push({ content: text, role: "assistant" });
    }
  }
  return out;
}
