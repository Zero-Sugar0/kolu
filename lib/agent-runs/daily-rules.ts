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
