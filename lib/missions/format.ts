// Labels shared by the missions list and the mission detail page.

export const STATUS_LABELS: Record<string, string> = {
  active: "Working",
  completed: "Completed",
  failed: "Failed",
  paused: "Paused",
  stopped: "Stopped",
  waiting: "Waiting for next cycle",
};

export const EVENT_LABELS: Record<string, string> = {
  approval_requested: "Needs approval",
  approved: "Approved",
  blocked: "Blocked",
  completed: "Completed",
  cycle: "Cycle",
  done: "Done",
  error: "Error",
  note: "Note",
  notify: "Notice sent",
  paused: "Paused",
  rejected: "Rejected",
  restarted: "Restarted",
  resumed: "Resumed",
  sent: "Sent",
  started: "Started",
  stop_requested: "Stop requested",
  stopped: "Stopped",
};

export const APPROVAL_LABELS: Record<string, string> = {
  approved: "Approved",
  expired: "Expired",
  failed: "Send failed",
  pending: "Waiting for you",
  rejected: "Rejected",
  sending: "Sending",
  sent: "Sent",
  unknown: "Outcome unknown",
};

// Approvals whose send did not finish cleanly. The owner must check these.
export const APPROVAL_NEEDS_ATTENTION = ["failed", "unknown"];

export const ACTIVE_STATUSES = ["active", "waiting", "paused"];

export function isActiveStatus(status: string) {
  return ACTIVE_STATUSES.includes(status);
}

// Colour tones for status pills and timeline badges.
export const STATUS_TONE: Record<string, string> = {
  active: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  completed: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  failed: "bg-red-500/15 text-red-700 dark:text-red-300",
  paused: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  stopped: "bg-zinc-500/15 text-zinc-700 dark:text-zinc-300",
  waiting: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
};

export const EVENT_TONE: Record<string, string> = {
  approval_requested: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  approved: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  blocked: "bg-red-500/15 text-red-700 dark:text-red-300",
  completed: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  cycle: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  error: "bg-red-500/15 text-red-700 dark:text-red-300",
  note: "bg-muted text-muted-foreground",
  quiet: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300",
  rejected: "bg-zinc-500/15 text-zinc-700 dark:text-zinc-300",
  restarted: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  sent: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
};
