import type { ModelMessage } from "ai";
import { convertToModelMessages } from "ai";
import type { DBMessage } from "@/lib/db/schema";
import { convertToUIMessages } from "@/lib/utils";

// Channel turns share the web chat history, including tool calls and results.
export async function channelHistoryMessages(
  rows: DBMessage[]
): Promise<ModelMessage[]> {
  const ui = convertToUIMessages(rows);
  const messages = await convertToModelMessages(ui);
  return messages.filter((message) => {
    if (typeof message.content === "string") {
      return message.content.length > 0;
    }
    return Array.isArray(message.content) && message.content.length > 0;
  });
}

export function historyHasToolResult(messages: ModelMessage[]): boolean {
  return messages.some(
    (message) =>
      message.role === "tool" ||
      (Array.isArray(message.content) &&
        message.content.some(
          (part) =>
            typeof part === "object" &&
            part !== null &&
            "type" in part &&
            (part.type === "tool-result" || part.type === "tool-call")
        ))
  );
}
