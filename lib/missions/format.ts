import type { PillTone } from "@/lib/ui/accents";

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
export const STATUS_PILL_TONE: Record<string, PillTone> = {
  active: "emerald",
  completed: "violet",
  failed: "rose",
  paused: "amber",
  stopped: "slate",
  waiting: "sky",
};

export const EVENT_PILL_TONE: Record<string, PillTone> = {
  approval_requested: "amber",
  approved: "emerald",
  blocked: "rose",
  completed: "violet",
  cycle: "sky",
  error: "rose",
  quiet: "indigo",
  rejected: "slate",
  restarted: "sky",
  sent: "emerald",
};
