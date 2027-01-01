// Task text Jev sees when deciding whether an action matches the request.
// Pure helpers stay separate from the database lookup.

import { prepareDecisionState } from "@/lib/decisions/context";

export function latestUserRequestFromMessages(
  messages: { parts?: unknown; role?: string }[]
): string | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.role !== "user") {
      continue;
    }
    const parts = Array.isArray(message.parts) ? message.parts : [];
    const text = parts
      .flatMap((part) =>
        part &&
        typeof part === "object" &&
        "type" in part &&
        part.type === "text" &&
        "text" in part &&
        typeof part.text === "string"
          ? [part.text]
          : []
      )
      .join(" ")
      .trim();
    if (text.length > 0) {
      return prepareDecisionState(text, 4000).state;
    }
  }
  return null;
}

export async function resolveUserRequest(input: {
  chatId?: string | null;
  userRequest?: string | null;
}): Promise<string | null> {
  const given = input.userRequest?.trim();
  if (given) {
    return prepareDecisionState(given, 4000).state;
  }
  if (!input.chatId) {
    return null;
  }
  try {
    const { getMessagesByChatId } = await import("@/lib/db/queries");
    const rows = await getMessagesByChatId({ id: input.chatId });
    return latestUserRequestFromMessages(rows);
  } catch {
    return null;
  }
}
