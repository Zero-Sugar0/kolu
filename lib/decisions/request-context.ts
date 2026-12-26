// Task text Jev sees when deciding whether an action matches the request.
// Pure helpers stay separate from the database lookup.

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
      return text.slice(0, 4000);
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
    return given.slice(0, 4000);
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
