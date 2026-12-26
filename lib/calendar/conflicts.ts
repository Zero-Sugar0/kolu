// Calendar time rules. Pure, so the overlap and conflict logic is tested without a database.
// An event runs from its start to its end, and the end is not included: 10:00 to 11:00 does not conflict
// with 11:00 to 12:00. An event with no end time is treated as 30 minutes long, so events made before
// durations existed still count for conflicts.

export const DEFAULT_EVENT_MINUTES = 30;
const MINUTE_MS = 60_000;

export type Span = { endsAt: Date | null; startsAt: Date };

export function effectiveEnd(span: Span): Date {
  return (
    span.endsAt ??
    new Date(span.startsAt.getTime() + DEFAULT_EVENT_MINUTES * MINUTE_MS)
  );
}

export function overlaps(
  a: { end: Date; start: Date },
  b: { end: Date; start: Date }
): boolean {
  return (
    a.start.getTime() < b.end.getTime() && b.start.getTime() < a.end.getTime()
  );
}

// The events, among those given, that overlap the candidate. The event being changed is skipped by id.
export function findConflicts<T extends Span & { id: string }>(
  candidate: { end: Date; start: Date },
  events: T[],
  excludeId?: string
): T[] {
  return events.filter(
    (event) =>
      event.id !== excludeId &&
      overlaps(candidate, { end: effectiveEnd(event), start: event.startsAt })
  );
}

export function endFromDuration(start: Date, minutes: number): Date {
  return new Date(start.getTime() + minutes * MINUTE_MS);
}
