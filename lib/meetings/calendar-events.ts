// Pure Calendar V2 helpers: titles, auto-join decisions, and dedupe keys.

export type CalendarEventLike = {
  end_time?: string | null;
  id: string;
  is_deleted?: boolean;
  meeting_url?: string | null;
  raw?: unknown;
  start_time?: string | null;
  title?: string | null;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

export function calendarEventTitle(event: CalendarEventLike): string {
  const raw = asRecord(event.raw);
  if (typeof raw?.summary === "string" && raw.summary.trim()) {
    return raw.summary.trim().slice(0, 300);
  }
  if (typeof raw?.subject === "string" && raw.subject.trim()) {
    return raw.subject.trim().slice(0, 300);
  }
  if (typeof event.title === "string" && event.title.trim()) {
    return event.title.trim().slice(0, 300);
  }
  return "Calendar meeting";
}

export function calendarEventHasMeetingUrl(event: CalendarEventLike): boolean {
  return typeof event.meeting_url === "string" && event.meeting_url.length > 0;
}

export function shouldScheduleCalendarBot(input: {
  autoJoin: boolean;
  event: CalendarEventLike;
  now?: Date;
}): boolean {
  if (!input.autoJoin || input.event.is_deleted) {
    return false;
  }
  if (!calendarEventHasMeetingUrl(input.event)) {
    return false;
  }
  const end = input.event.end_time ? new Date(input.event.end_time) : null;
  if (end && !Number.isNaN(end.getTime())) {
    const now = input.now ?? new Date();
    if (end.getTime() <= now.getTime()) {
      return false;
    }
  }
  return true;
}

// One bot per Yed user per meeting instance. Recall scopes keys to the
// workspace, so the user id keeps two businesses from sharing a bot.
export function calendarDedupKey(input: {
  meetingUrl: string;
  startTime: string;
  userId: string;
}): string {
  return `${input.userId}-${input.startTime}-${input.meetingUrl}`.slice(
    0,
    2000
  );
}

export function calendarJoinAt(
  startTime: string,
  now: Date = new Date()
): string {
  const start = new Date(startTime);
  if (Number.isNaN(start.getTime())) {
    return now.toISOString();
  }
  // Join a minute early when the event is still far enough out for a scheduled bot.
  const early = new Date(start.getTime() - 60_000);
  if (early.getTime() - now.getTime() > 10 * 60_000) {
    return early.toISOString();
  }
  return start.toISOString();
}
