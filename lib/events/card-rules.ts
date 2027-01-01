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

// The app a trigger belongs to, as a short label: "GMAIL_NEW_GMAIL_MESSAGE" becomes "Gmail".
export function appLabelFromTrigger(slug: string): string {
  const [first = ""] = slug.toLowerCase().split("_").filter(Boolean);
  return first.charAt(0).toUpperCase() + first.slice(1);
}

// "GMAIL_NEW_GMAIL_MESSAGE" becomes "Gmail · New message".
export function triggerDisplayLabel(slug: string): string {
  const app = appLabelFromTrigger(slug);
  const words = slug.toLowerCase().split("_").filter(Boolean);
  const rest = words.slice(1).filter((word) => word !== words[0]);
  const action = rest.join(" ");
  if (!action) {
    return app;
  }
  return `${app} · ${action.charAt(0).toUpperCase()}${action.slice(1)}`;
}

// The toolkit slugs a trigger may belong to, longest first. Composio slugs are lowercase and may hold
// underscores (granola_mcp, one_drive, google_maps), so each prefix is tried both ways:
// "GRANOLA_MCP_NEW_NOTE" tries "granola_mcp", then "granolamcp", then "granola".
export function toolkitCandidates(slug: string): string[] {
  const parts = slug.toLowerCase().split("_").filter(Boolean);
  const candidates: string[] = [];
  for (const count of [2, 1]) {
    if (parts.length > count) {
      const prefix = parts.slice(0, count);
      candidates.push(prefix.join("_"), prefix.join(""));
    }
  }
  return [...new Set(candidates)];
}

// Processed and failed are final. Halted waits for the owner, so it is still followed.
export function isFinishedEventStatus(status: string): boolean {
  return status === "processed" || status === "failed";
}

export const EVENT_POLL_MS = 15_000;

export function eventPollMs(status: string): number {
  return isFinishedEventStatus(status) ? 0 : EVENT_POLL_MS;
}
