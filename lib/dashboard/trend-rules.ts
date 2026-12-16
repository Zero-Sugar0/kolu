// Trend rules for the proactive review. Pure, so they are tested without the database.

// A drop is flagged only when the week before had enough activity for the change to mean
// something. A drop from two calls to one is not news.
export const MIN_PREVIOUS_FOR_TREND = 5;
export const DROP_PERCENT_TO_FLAG = 40;

export function isNotableDrop(current: number, previous: number): boolean {
  if (previous < MIN_PREVIOUS_FOR_TREND) {
    return false;
  }
  const change = ((current - previous) / previous) * 100;
  return change <= -DROP_PERCENT_TO_FLAG;
}

// The Monday that starts the week of a date (UTC), as YYYY-MM-DD. It names a weekly summary
// or trend once per week, so a daily check does not repeat it.
export function weekKey(now: Date): string {
  const day = (now.getUTCDay() + 6) % 7;
  const monday = new Date(now);
  monday.setUTCDate(monday.getUTCDate() - day);
  return monday.toISOString().slice(0, 10);
}
