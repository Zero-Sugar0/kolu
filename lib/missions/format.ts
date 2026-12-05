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
  resumed: "Resumed",
  sent: "Sent",
  started: "Started",
  stop_requested: "Stop requested",
  stopped: "Stopped",
};

export const ACTIVE_STATUSES = ["active", "waiting", "paused"];

export function isActiveStatus(status: string) {
  return ACTIVE_STATUSES.includes(status);
}
