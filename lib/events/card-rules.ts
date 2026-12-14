// Rules for the event card in the chat. Pure, so they are tested.

export const EVENT_UPDATE_PART = "event-update";

export const EVENT_STATUS_LABEL: Record<string, string> = {
  failed: "Failed",
  halted: "Needs you",
  pending: "Received",
  processed: "Done",
  processing: "Handling",
  queued: "Queued",
};

export const EVENT_STATUS_TONE: Record<string, string> = {
  failed: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
  halted: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  pending: "bg-muted text-muted-foreground",
  processed: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  processing: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  queued: "bg-muted text-muted-foreground",
};

// "gmail_new_message" becomes "Gmail new message". The slug is only a label, never parsed further.
export function humanTriggerName(slug: string): string {
  const words = slug.toLowerCase().split("_").filter(Boolean).join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// Processed and failed are final. Halted waits for the owner, so it is still followed.
export function isFinishedEventStatus(status: string): boolean {
  return status === "processed" || status === "failed";
}

export const EVENT_POLL_MS = 15_000;

export function eventPollMs(status: string): number {
  return isFinishedEventStatus(status) ? 0 : EVENT_POLL_MS;
}
