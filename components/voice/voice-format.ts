import type { PillTone } from "@/lib/ui/accents";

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

export const STATUS_PILL_TONE: Record<string, PillTone> = {
  failed: "rose",
  in_progress: "emerald",
  queued: "amber",
};
