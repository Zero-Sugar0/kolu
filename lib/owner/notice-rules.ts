// Limits on what the agent sends the owner on its own. Pure, so they can be tested.
// Quiet hours do not apply to the agent's own messages: the owner asked for that.

export const OWNER_NOTICES_PER_HOUR = 6;
export const OWNER_NOTICE_MAX_CHARS = 1000;

export function withinNoticeLimit(noticesSentLastHour: number): boolean {
  return noticesSentLastHour < OWNER_NOTICES_PER_HOUR;
}

export function noticeText(raw: string): string {
  const text = raw.trim();
  if (!text) {
    throw new Error("A notice needs some text.");
  }
  return text.slice(0, OWNER_NOTICE_MAX_CHARS);
}
