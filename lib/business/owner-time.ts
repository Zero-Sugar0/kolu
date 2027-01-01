import { parseOwnerDateTime } from "@/lib/business/parse-when";

// A time that carries its own UTC offset ("Z", "+01:00", "-0500") is exact, so it
// does not need the owner's zone. Anything else is a wall-clock time in the owner's zone.
const HAS_OFFSET = /(?:Z|[+-]\d{2}:?\d{2})$/i;

export const NO_TIME_ZONE_MESSAGE =
  "Your time zone is not set. Save it with setTimeZone first, or give the time with a UTC offset such as 2027-01-05T09:00:00+00:00.";

export type OwnerTime = {
  date?: Date;
  error?: string;
  code?: "no_zone" | "invalid";
};

// Reads a date-time the way the owner means it. It never falls back to UTC
// silently: a wall-clock time with no saved zone is refused with a clear error.
export function resolveOwnerTime(
  value: string,
  timeZone: string | undefined
): OwnerTime {
  const trimmed = value.trim();
  if (!(timeZone || HAS_OFFSET.test(trimmed))) {
    return { code: "no_zone", error: NO_TIME_ZONE_MESSAGE };
  }
  const date = timeZone
    ? parseOwnerDateTime(trimmed, timeZone)
    : new Date(trimmed);
  if (!date || Number.isNaN(date.getTime())) {
    return {
      code: "invalid",
      error: `"${value}" is not a valid date-time.`,
    };
  }
  return { date };
}

// A readable date and time in the owner's zone, for replies and digests.
export function describeInZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    hour: "2-digit",
    hourCycle: "h23",
    minute: "2-digit",
    month: "long",
    timeZone,
    timeZoneName: "short",
    weekday: "long",
    year: "numeric",
  }).format(date);
}
