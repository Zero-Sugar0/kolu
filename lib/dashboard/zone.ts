// Calendar and clock arithmetic in an owner's time zone. Only Intl and Date are used, so every rule is
// tested without a database. The zone is an IANA name such as "Africa/Accra"; anything else is UTC.

const ISO_WEEKDAY: Record<string, number> = {
  Fri: 5,
  Mon: 1,
  Sat: 6,
  Sun: 7,
  Thu: 4,
  Tue: 2,
  Wed: 3,
};

export type WallClock = { day: string; hour: number; isoWeekday: number };

export function isValidTimeZone(
  zone: string | null | undefined
): zone is string {
  if (!zone) {
    return false;
  }
  try {
    return (
      Intl.DateTimeFormat("en-US", { timeZone: zone }).resolvedOptions()
        .timeZone.length > 0
    );
  } catch {
    return false;
  }
}

export function zoneOrUtc(zone: string | null | undefined): string {
  return isValidTimeZone(zone) ? zone : "UTC";
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(zone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
      minute: "2-digit",
      month: "2-digit",
      second: "2-digit",
      timeZone: zone,
      weekday: "short",
      year: "numeric",
    });
    formatters.set(zone, formatter);
  }
  return formatter;
}

function partsOf(instant: Date, zone: string): Record<string, string> {
  return Object.fromEntries(
    formatterFor(zone)
      .formatToParts(instant)
      .map((part) => [part.type, part.value])
  );
}

// The local calendar day, hour and weekday of an instant in the zone.
export function wallClock(instant: Date, zone: string): WallClock {
  const parts = partsOf(instant, zone);
  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
    isoWeekday: ISO_WEEKDAY[parts.weekday] ?? 1,
  };
}

// The local calendar day (YYYY-MM-DD) of an instant in the zone.
export function localDay(instant: Date, zone: string): string {
  return wallClock(instant, zone).day;
}

// Adds whole calendar days to a YYYY-MM-DD day.
export function addDays(day: string, days: number): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date + days))
    .toISOString()
    .slice(0, 10);
}

// How far the zone's wall clock is ahead of UTC at an instant, in milliseconds.
function offsetAt(instant: Date, zone: string): number {
  const parts = partsOf(instant, zone);
  const wall = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second)
  );
  return wall - (instant.getTime() - instant.getUTCMilliseconds());
}

// The instant at which a local calendar day starts in the zone. Corrected once, so a day that starts
// on the other side of a daylight-saving change still lands on local midnight.
export function startOfDay(day: string, zone: string): Date {
  const [year, month, date] = day.split("-").map(Number);
  const asUtc = Date.UTC(year, month - 1, date);
  const first = asUtc - offsetAt(new Date(asUtc), zone);
  return new Date(asUtc - offsetAt(new Date(first), zone));
}

// Milliseconds since local midnight on the zone's wall clock at an instant.
export function msIntoDay(instant: Date, zone: string): number {
  const parts = partsOf(instant, zone);
  return (
    ((Number(parts.hour) * 60 + Number(parts.minute)) * 60 +
      Number(parts.second)) *
      1000 +
    instant.getUTCMilliseconds()
  );
}

// The instant at which a local day's wall clock reads the given time. Corrected twice, so a time on a
// day that changes its offset (a clock change) keeps the same local time of day.
export function localInstant(day: string, msIn: number, zone: string): Date {
  const [year, month, date] = day.split("-").map(Number);
  const asUtc = Date.UTC(year, month - 1, date) + msIn;
  const first = asUtc - offsetAt(new Date(asUtc), zone);
  return new Date(asUtc - offsetAt(new Date(first), zone));
}
