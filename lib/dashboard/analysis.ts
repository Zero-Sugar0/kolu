import type { DashboardTone } from "@/lib/dashboard/types";

export { previousNow } from "@/lib/dashboard/range";

import { wallClock } from "@/lib/dashboard/zone";

// Pure analysis for the dashboard's displays. No database, so every rule is tested.

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Counts of events per weekday (Monday first) and hour, in the owner's time zone, so the heatmap
// shows when the business is busy across the whole period.
export function heatmapCounts(times: Date[], zone = "UTC"): number[][] {
  const grid = emptyGrid();
  for (const time of times) {
    const clock = wallClock(time, zone);
    grid[clock.isoWeekday - 1][clock.hour] += 1;
  }
  return grid;
}

export function emptyGrid(): number[][] {
  return Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
}

// Builds the weekday-by-hour grid from counts the database has already grouped. isoWeekday runs
// Monday = 1 to Sunday = 7.
export function gridFrom(
  rows: { hour: number; isoWeekday: number; n: number }[]
): number[][] {
  const grid = emptyGrid();
  for (const row of rows) {
    grid[row.isoWeekday - 1][row.hour] += row.n;
  }
  return grid;
}

export function addGrids(a: number[][], b: number[][]): number[][] {
  return a.map((row, day) => row.map((value, hour) => value + b[day][hour]));
}

// The current period is "now minus its length"; the previous period is the same length
// before that. Returns the "now" to use for the previous period's buckets.

// Change from the previous period as a whole percentage. Null when there was nothing
// before to compare with, so the card says "new" rather than showing an infinite change.
export function percentChange(
  current: number,
  previous: number
): number | null {
  if (previous === 0) {
    return null;
  }
  return Math.round(((current - previous) / previous) * 100);
}

const SEVERITY: Record<DashboardTone, number> = {
  danger: 0,
  info: 3,
  neutral: 6,
  primary: 2,
  success: 5,
  violet: 4,
  warning: 1,
};

// Ranks what needs the owner: the most urgent first (danger, then warning, and so on),
// keeping the order given within the same tone. Capped, so the list stays short.
export const ATTENTION_LIMIT = 8;

export function rankAttention<T extends { tone: DashboardTone }>(
  items: T[]
): T[] {
  return items
    .map((item, index) => ({ index, item }))
    .sort(
      (a, b) =>
        SEVERITY[a.item.tone] - SEVERITY[b.item.tone] || a.index - b.index
    )
    .slice(0, ATTENTION_LIMIT)
    .map((entry) => entry.item);
}
