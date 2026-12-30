const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const OFFSET_LESS = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/;

function zoneOffsetMinutes(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    hour: "numeric",
    hour12: false,
    minute: "numeric",
    month: "numeric",
    second: "numeric",
    timeZone,
    year: "numeric",
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts.map((part) => [part.type, Number(part.value)])
  );
  const asUtc = Date.UTC(
    values.year,
    values.month - 1,
    values.day,
    values.hour === 24 ? 0 : values.hour,
    values.minute,
    values.second
  );
  return (asUtc - date.getTime()) / 60_000;
}

function wallTimeInZone(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string
) {
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second);
  const first = new Date(utcGuess);
  const offset = zoneOffsetMinutes(first, timeZone);
  const adjusted = new Date(utcGuess - offset * 60_000);
  const secondOffset = zoneOffsetMinutes(adjusted, timeZone);
  if (secondOffset === offset) {
    return adjusted;
  }
  return new Date(utcGuess - secondOffset * 60_000);
}

// Date-only and offset-less times are read in the owner's zone. A value that
// already has Z or an offset keeps that instant.
export function parseOwnerDateTime(
  value: string,
  timeZone: string
): Date | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (DATE_ONLY.test(trimmed)) {
    const [year, month, day] = trimmed.split("-").map(Number);
    return wallTimeInZone(year, month, day, 0, 0, 0, timeZone);
  }
  if (OFFSET_LESS.test(trimmed)) {
    const normalized = trimmed.replace(" ", "T");
    const [datePart, timePart] = normalized.split("T");
    const [year, month, day] = datePart.split("-").map(Number);
    const [hour, minute, second = "0"] = timePart.split(":");
    return wallTimeInZone(
      year,
      month,
      day,
      Number(hour),
      Number(minute),
      Number(second),
      timeZone
    );
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
