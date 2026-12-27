// Mission notices are saved into the originating chat. Poll the cheap message
// count so those notices appear without a reload. SWR stops while the tab is hidden.
export const CHAT_COUNT_POLL_MS = 15_000;

type PartLike = { type?: unknown };

export function chatHasMissionUpdate(
  messages: { parts?: PartLike[] }[]
): boolean {
  return messages.some((message) =>
    (message.parts ?? []).some((part) => part.type === "mission-update")
  );
}

export function chatCountPollMs(
  _messages: { parts?: PartLike[] }[] = []
): number {
  return CHAT_COUNT_POLL_MS;
}
