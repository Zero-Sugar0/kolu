// Finds open times in a window for the owner's calendar. Calendar events store a start
// time but no end, so each event is treated as busy for `eventMinutes` after it starts.

export type FreeSlot = { start: Date; end: Date };

export function minuteOfDay(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    hourCycle: "h23",
    minute: "numeric",
    timeZone,
  }).formatToParts(date);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

const STEP_MINUTES = 15;
const MINUTE_MS = 60_000;

export function findFreeSlots(input: {
  busyStarts: Date[];
  durationMinutes: number;
  endHour: number;
  eventMinutes: number;
  from: Date;
  limit: number;
  startHour: number;
  timeZone: string;
  to: Date;
}): FreeSlot[] {
  const {
    busyStarts,
    durationMinutes,
    endHour,
    eventMinutes,
    from,
    limit,
    startHour,
    timeZone,
    to,
  } = input;
  const stepMs = STEP_MINUTES * MINUTE_MS;
  const durationMs = durationMinutes * MINUTE_MS;
  const busy = busyStarts.map((start) => ({
    end: start.getTime() + eventMinutes * MINUTE_MS,
    start: start.getTime(),
  }));
  const slots: FreeSlot[] = [];
  let cursor = Math.ceil(from.getTime() / stepMs) * stepMs;
  while (cursor + durationMs <= to.getTime() && slots.length < limit) {
    const candidate = new Date(cursor);
    const startMinute = minuteOfDay(candidate, timeZone);
    const inWorkingHours =
      startMinute >= startHour * 60 &&
      startMinute + durationMinutes <= endHour * 60;
    const end = cursor + durationMs;
    const clashes = busy.some((b) => cursor < b.end && end > b.start);
    if (inWorkingHours && !clashes) {
      slots.push({ end: new Date(end), start: candidate });
      // Later slots do not overlap the one just offered.
      cursor = end;
      continue;
    }
    cursor += stepMs;
  }
  return slots;
}
