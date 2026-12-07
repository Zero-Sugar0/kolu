// Included browser time, counted in minutes. Browser Use's pay-as-you-go price
// is $0.06 per browser hour, billed by the minute with a one minute minimum.
// Browserbase's first paid plan includes 100 hours, then $0.12 an hour.
// Kolu's published browser credit converts at the $0.06 rate, rounded down to
// a clean number of hours so the allowance stays inside that credit.
// Starter $5 → 80 hours. Growth $15 → 250 hours. Business $30 → 500 hours.

export const BROWSER_HOUR_USD = 0.06;
export const BROWSER_MINUTE_USD = BROWSER_HOUR_USD / 60;

export const BROWSER_HOURS = {
  business: 500,
  growth: 250,
  starter: 80,
} as const;

export type BrowserPlan = keyof typeof BROWSER_HOURS;

export function browserMinutesFor(plan: BrowserPlan) {
  return BROWSER_HOURS[plan] * 60;
}

// One active minute is counted once. A later action in that same minute is not
// a second minute.
export function shouldCountBrowserMinute(lastAt: number | null, now: number) {
  if (lastAt === null) {
    return true;
  }
  return now - lastAt >= 60_000;
}

export function formatBrowserTime(minutes: number): string {
  const whole = Math.max(0, Math.round(minutes));
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  if (hours === 0) {
    return `${rest}m`;
  }
  if (rest === 0) {
    return `${hours}h`;
  }
  return `${hours}h ${rest}m`;
}
