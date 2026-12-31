// Stable keys so a retried arm timer reuses the reminder it already scheduled.
export function calendarReminderIdempotencyKey(input: {
  armTimerId?: string;
  eventId: string;
  kind: "arm" | "reminder";
  remindAt: Date;
}): string {
  const stamp = input.remindAt.toISOString();
  if (input.kind === "reminder") {
    return `calendar:${input.eventId}:reminder:${stamp}`;
  }
  return `calendar:${input.eventId}:arm:${stamp}:${input.armTimerId ?? "new"}`;
}
