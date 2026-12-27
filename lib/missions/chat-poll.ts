// Mission notices are saved into the originating chat. Poll faster only while
// that chat already shows a mission card. Other chats keep the cheaper interval.
export const CHAT_COUNT_POLL_MS = 60_000;
export const CHAT_MISSION_POLL_MS = 15_000;

type PartLike = { type?: unknown };

export function chatHasMissionUpdate(
  messages: { parts?: PartLike[] }[]
): boolean {
  return messages.some((message) =>
    (message.parts ?? []).some((part) => part.type === "mission-update")
  );
}

export function chatCountPollMs(
  messages: { parts?: PartLike[] }[] = []
): number {
  return chatHasMissionUpdate(messages)
    ? CHAT_MISSION_POLL_MS
    : CHAT_COUNT_POLL_MS;
}
