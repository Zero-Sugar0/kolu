// When the daily check is due, and which tools it may use. Pure, so tests can
// lock both without a database. The check starts at 08:00 in the owner's time
// zone and stays due until it has run, so a busy hour does not skip anyone.

export const DAILY_CHECK_LOCAL_HOUR = 8;
export const MIN_HOURS_BETWEEN_CHECKS = 20;

// The morning run can update the owner's work, leave a note, ask before anything
// risky, and send one message. It cannot call, meet, browse, or spend.
export const DAILY_CHECK_TOOL_NAMES = [
  "approvalRequest",
  "listTasks",
  "notifyOwner",
  "updateTask",
  "writeMemoryFile",
] as const;

export function isDailyCheckTool(name: string) {
  return (DAILY_CHECK_TOOL_NAMES as readonly string[]).includes(name);
}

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
  if (localHour(input.now, input.timeZone) < DAILY_CHECK_LOCAL_HOUR) {
    return false;
  }
  if (!input.lastRunAt) {
    return true;
  }
  const hours = (input.now.getTime() - input.lastRunAt.getTime()) / 3_600_000;
  return hours >= MIN_HOURS_BETWEEN_CHECKS;
}

// Check-ins run inside the owner's working day, from 08:00 to 22:00 local time.
// "Once a day" uses the morning review, so only "every-4-hours" is timed here.
export const CHECK_IN_START_HOUR = 8;
export const CHECK_IN_END_HOUR = 22;
const EVERY_4_HOURS = "every-4-hours";

function hoursSince(at: Date | null, now: Date): number {
  return at
    ? (now.getTime() - at.getTime()) / 3_600_000
    : Number.POSITIVE_INFINITY;
}

function inWorkingWindow(now: Date, timeZone: string): boolean {
  const hour = localHour(now, timeZone);
  return hour >= CHECK_IN_START_HOUR && hour < CHECK_IN_END_HOUR;
}

// Off, and anything unknown, never runs. Every 4 hours runs once per 4 hours
// inside the working window.
export function isDueForCheckIn(input: {
  checkInFrequency: string;
  lastCheckInAt: Date | null;
  now: Date;
  timeZone: string;
}): boolean {
  if (input.checkInFrequency !== EVERY_4_HOURS) {
    return false;
  }
  if (!inWorkingWindow(input.now, input.timeZone)) {
    return false;
  }
  return hoursSince(input.lastCheckInAt, input.now) >= 4;
}

// A daily digest goes out once a day, after 08:00. An every-4-hours digest
// follows the working window. Off never sends.
export function isDueForDigest(input: {
  digestFrequency: string;
  lastDigestAt: Date | null;
  now: Date;
  timeZone: string;
}): boolean {
  if (input.digestFrequency === "daily") {
    return (
      localHour(input.now, input.timeZone) >= DAILY_CHECK_LOCAL_HOUR &&
      hoursSince(input.lastDigestAt, input.now) >= MIN_HOURS_BETWEEN_CHECKS
    );
  }
  if (input.digestFrequency === EVERY_4_HOURS) {
    return (
      inWorkingWindow(input.now, input.timeZone) &&
      hoursSince(input.lastDigestAt, input.now) >= 4
    );
  }
  return false;
}

// The review prompt lists this many overdue tasks. The rest are counted, so the
// agent can say how many it has not seen and fetch them with listTasks.
export const MAX_OVERDUE_IN_REVIEW = 20;

export function overdueForReview<T>(overdue: T[]): {
  hidden: number;
  listed: T[];
} {
  return {
    hidden: Math.max(0, overdue.length - MAX_OVERDUE_IN_REVIEW),
    listed: overdue.slice(0, MAX_OVERDUE_IN_REVIEW),
  };
}
