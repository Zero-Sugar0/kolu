import {
  SCHEDULE_OPTIONS,
  type ScheduleOptionId,
} from "@/lib/recipes/schedule-options";

const DAY_MS = 24 * 60 * 60 * 1000;

export function isScheduleKind(value: string): value is ScheduleOptionId {
  return SCHEDULE_OPTIONS.some((option) => option.id === value);
}

// Next fire time for a recipe schedule. Pure, so the runner tests can lock it.
export function nextRecipeRunAt(kind: ScheduleOptionId, from: Date): Date {
  const next = new Date(from.getTime());
  if (kind === "daily") {
    next.setTime(from.getTime() + DAY_MS);
    return next;
  }
  if (kind === "every-3-days") {
    next.setTime(from.getTime() + 3 * DAY_MS);
    return next;
  }
  if (kind === "weekly") {
    next.setTime(from.getTime() + 7 * DAY_MS);
    return next;
  }
  if (kind === "twice-weekly") {
    next.setTime(from.getTime() + 3.5 * DAY_MS);
    return next;
  }
  if (kind === "monthly") {
    const year = next.getUTCFullYear();
    const month = next.getUTCMonth() + 1;
    const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const day = Math.min(next.getUTCDate(), lastDay);
    return new Date(
      Date.UTC(
        year,
        month,
        day,
        next.getUTCHours(),
        next.getUTCMinutes(),
        next.getUTCSeconds(),
        next.getUTCMilliseconds()
      )
    );
  }
  // weekdays: skip Saturday and Sunday
  do {
    next.setTime(next.getTime() + DAY_MS);
  } while (next.getUTCDay() === 0 || next.getUTCDay() === 6);
  return next;
}
