// When an owner's check-ins are due. The owner picks times of day (on a 15-minute grid) and
// the days they apply. Times are read in the owner's own time zone. Pure, so it is tested
// without the database or the clock.

export const SLOT_MINUTES = 15;
export const MAX_CHECK_IN_TIMES = 12;
// A check-in is still run this long after its time, in case the scheduler was late. After
// that the slot is skipped, so a check-in never arrives hours late. Hourly ticks can land
// up to an hour after a quarter-hour slot, so the grace covers that hour plus a short delay.
export const SLOT_GRACE_MS = 75 * 60_000;

const TIME = /^([01]\d|2[0-3]):(00|15|30|45)$/;

// Valid times, unique and in order. Null when any time is malformed or there are too many.
export function normaliseCheckInTimes(
  times: readonly string[]
): string[] | null {
  const unique = [...new Set(times.map((time) => time.trim()))];
  if (
    unique.length > MAX_CHECK_IN_TIMES ||
    unique.some((time) => !TIME.test(time))
  ) {
    return null;
  }
  return unique.sort();
}

// Days are ISO weekdays: 1 is Monday, 7 is Sunday. Null when empty or out of range.
export function normaliseCheckInDays(days: readonly number[]): number[] | null {
  const unique = [...new Set(days)];
  if (
    unique.length === 0 ||
    unique.some((day) => !Number.isInteger(day) || day < 1 || day > 7)
  ) {
    return null;
  }
  return unique.sort((a, b) => a - b);
}

const WEEKDAY_NUMBER: Record<string, number> = {
  Fri: 5,
  Mon: 1,
  Sat: 6,
  Sun: 7,
  Thu: 4,
  Tue: 2,
  Wed: 3,
};

type LocalParts = {
  day: number;
  hour: number;
  minute: number;
  month: number;
  weekday: number;
  year: number;
};

function localParts(instant: Date, timeZone: string): LocalParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
    minute: "2-digit",
    month: "2-digit",
    timeZone,
    weekday: "short",
    year: "numeric",
  }).formatToParts(instant);
  const value = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return {
    day: Number(value("day")),
    hour: Number(value("hour")) % 24,
    minute: Number(value("minute")),
    month: Number(value("month")),
    weekday: WEEKDAY_NUMBER[value("weekday")] ?? 0,
    year: Number(value("year")),
  };
}

// How far the zone is ahead of UTC at an instant, in milliseconds.
function zoneOffsetMs(instant: Date, timeZone: string): number {
  const local = localParts(instant, timeZone);
  const asUtc = Date.UTC(
    local.year,
    local.month - 1,
    local.day,
    local.hour,
    local.minute
  );
  return asUtc - Math.floor(instant.getTime() / 60_000) * 60_000;
}

// The moment a time of day falls on today's date in the owner's zone.
export function slotInstant(now: Date, timeZone: string, time: string): Date {
  const [hour, minute] = time.split(":").map(Number);
  const today = localParts(now, timeZone);
  const wallClock = Date.UTC(
    today.year,
    today.month - 1,
    today.day,
    hour,
    minute
  );
  // Adjust twice, so a daylight-saving change on that day lands on the right moment.
  const once = wallClock - zoneOffsetMs(new Date(wallClock), timeZone);
  return new Date(wallClock - zoneOffsetMs(new Date(once), timeZone));
}

// The latest check-in slot that is due now, or null when none is due.
export function latestDueSlot(input: {
  days: readonly number[];
  now: Date;
  timeZone: string;
  times: readonly string[];
}): Date | null {
  if (input.times.length === 0) {
    return null;
  }
  if (!input.days.includes(localParts(input.now, input.timeZone).weekday)) {
    return null;
  }
  const nowMs = input.now.getTime();
  const passed = input.times
    .map((time) => slotInstant(input.now, input.timeZone, time).getTime())
    .filter((slot) => slot <= nowMs);
  if (passed.length === 0) {
    return null;
  }
  const latest = Math.max(...passed);
  if (nowMs - latest > SLOT_GRACE_MS) {
    return null;
  }
  return new Date(latest);
}

export function isCheckInDue(input: {
  days: readonly number[];
  lastCheckInAt: Date | null;
  now: Date;
  timeZone: string;
  times: readonly string[];
}): boolean {
  const slot = latestDueSlot(input);
  if (!slot) {
    return false;
  }
  return !input.lastCheckInAt || input.lastCheckInAt.getTime() < slot.getTime();
}
