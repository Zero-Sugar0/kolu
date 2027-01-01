export function existingCalendarBot(input: {
  botId?: string | null;
  meetingId?: string | null;
}): { botId: string; meetingId: string | null } | null {
  const botId = input.botId?.trim() ?? "";
  if (!botId) {
    return null;
  }
  return { botId, meetingId: input.meetingId ?? null };
}
