// When the daily check is due, and which tools it may use. Pure, so tests can
// lock both without a database. The check starts at 08:00 in the owner's time
// zone and stays due until it has run, so a busy hour does not skip anyone.

// The morning run can update the owner's work, leave a note, ask before anything
// risky, and send one message. It cannot call, meet, browse, or spend.
export const DAILY_CHECK_TOOL_NAMES = [
  "approvalRequest",
  "calendarList",
  "knowledgeSearch",
  "listMemory",
  "listMemoryFiles",
  "listTasks",
  "notifyOwner",
  "readMemoryFile",
  "saveMemory",
  "editMemoryFile",
  "searchMemoryFiles",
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
