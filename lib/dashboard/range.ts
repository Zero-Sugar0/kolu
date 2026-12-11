import type { DashboardRange } from "@/lib/dashboard/types";

// The first moment a range covers, and the labels of its days, oldest first. Pure, so it is
// tested. "today" is one bucket per hour; "week" and "month" are one bucket per day.
export function rangeStart(range: DashboardRange, now: Date): Date {
  if (range === "today") {
    const start = new Date(now);
    start.setUTCHours(0, 0, 0, 0);
    return start;
  }
  const days = range === "week" ? 7 : 30;
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - (days - 1));
  return start;
}

export function bucketLabels(
  range: DashboardRange,
  now: Date
): { key: string; label: string }[] {
  if (range === "today") {
    return Array.from({ length: now.getUTCHours() + 1 }, (_, hour) => ({
      key: `${String(hour).padStart(2, "0")}`,
      label: `${String(hour).padStart(2, "0")}:00`,
    }));
  }
  const days = range === "week" ? 7 : 30;
  return Array.from({ length: days }, (_, index) => {
    const day = new Date(now);
    day.setUTCHours(0, 0, 0, 0);
    day.setUTCDate(day.getUTCDate() - (days - 1 - index));
    const iso = day.toISOString().slice(0, 10);
    return { key: iso, label: iso.slice(5) };
  });
}
