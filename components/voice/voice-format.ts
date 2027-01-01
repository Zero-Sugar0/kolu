export function formatWhen(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null || seconds === undefined) {
    return "in progress";
  }
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return minutes ? `${minutes}m ${rest}s` : `${rest}s`;
}

export const STATUS_LABEL: Record<string, string> = {
  completed: "Completed",
  failed: "Failed",
  in_progress: "Live",
  queued: "Starting",
};

export const STATUS_TONE: Record<string, string> = {
  completed: "bg-muted text-muted-foreground",
  failed:
    "bg-rose-500/10 text-rose-800 ring-1 ring-rose-500/20 dark:text-rose-300",
  in_progress:
    "bg-emerald-500/10 text-emerald-800 ring-1 ring-emerald-500/20 dark:text-emerald-300",
  queued:
    "bg-amber-500/10 text-amber-800 ring-1 ring-amber-500/20 dark:text-amber-300",
};
