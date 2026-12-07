// Browser time is a slice of the Kolu subscription, not a browser-only plan.
// Browserbase sells 100 hours for $20 and 500 hours for $99 because that price
// pays for browsers and nothing else. Kolu's price pays for the teammate, so
// the browser credit is about a tenth of those pools: 10, 30, and 60 hours.
// The month starts with that credit. Each new minute of use debits one minute.
// Our cost for those hours, at Browser Use's $0.06 an hour, is about $0.60,
// $1.80, and $3.60.

export const BROWSER_HOUR_USD = 0.06;
export const BROWSER_MINUTE_USD = BROWSER_HOUR_USD / 60;

export const BROWSER_HOURS = {
  business: 60,
  growth: 30,
  starter: 10,
} as const;

export type BrowserPlan = keyof typeof BROWSER_HOURS;

export const BROWSER_TIME_USED =
  "The included browser time for this month is used up, so the browser was not opened. It is part of the plan, not a separate charge. It refills next month.";

export function browserMinutesFor(plan: BrowserPlan | null) {
  return BROWSER_HOURS[plan ?? "starter"] * 60;
}

// A new minute can be debited only while the credited minutes are not used up.
export function canDebitBrowserMinute(
  usedMinutes: number,
  plan: BrowserPlan | null
) {
  return usedMinutes < browserMinutesFor(plan);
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
