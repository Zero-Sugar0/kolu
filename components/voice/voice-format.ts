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
  failed: "bg-destructive/10 text-destructive",
  in_progress: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  queued: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
};
