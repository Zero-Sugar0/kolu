// When the daily check is due for an owner. Pure, so the timing rules are testable.
// The check runs once a day at 08:00 in the owner's own time zone.

export const DAILY_CHECK_LOCAL_HOUR = 8;
const MIN_HOURS_BETWEEN_CHECKS = 20;

export function localHour(now: Date, timeZone: string): number {
  const hour = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    hour12: false,
    timeZone,
  })
    .formatToParts(now)
    .find((part) => part.type === "hour")?.value;
  // Some runtimes print midnight as 24.
  const parsed = Number(hour);
  return Number.isFinite(parsed) ? parsed % 24 : -1;
}

export function isDueForDailyCheck(input: {
  lastRunAt: Date | null;
  now: Date;
  timeZone: string;
}): boolean {
  if (localHour(input.now, input.timeZone) !== DAILY_CHECK_LOCAL_HOUR) {
    return false;
  }
  if (!input.lastRunAt) {
    return true;
  }
  const hours = (input.now.getTime() - input.lastRunAt.getTime()) / 3_600_000;
  return hours >= MIN_HOURS_BETWEEN_CHECKS;
}
