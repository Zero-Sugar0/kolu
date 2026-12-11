// Phone number allowance. Each plan includes one number. Every number after it costs its
// price plus a $0.25 fee, billed monthly. Pure, so the rule is tested.

export const INCLUDED_NUMBERS = 1;

// Added to each extra number's price, in cents.
export const EXTRA_NUMBER_FEE_CENTS = 25;

// Numbers beyond the included one, in the order they were bought.
export function extraNumbers<T>(numbersOldestFirst: T[]): T[] {
  return numbersOldestFirst.slice(INCLUDED_NUMBERS);
}

// The monthly amount for the extra numbers, in cents: each number's price plus the fee.
export function extraNumberCents(
  numbersOldestFirst: { priceCents: number }[]
): number {
  return extraNumbers(numbersOldestFirst).reduce(
    (sum, number) => sum + number.priceCents + EXTRA_NUMBER_FEE_CENTS,
    0
  );
}

// How long an extra number is held after the plan lapses before it is released.
export const LAPSE_GRACE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

// What the monthly job does with an extra number whose owner has no active plan:
// start the grace period, keep it while the period runs, or release it once it ends.
export function lapseAction(
  lapsedSince: Date | null,
  now: Date
): "start" | "keep" | "release" {
  if (!lapsedSince) {
    return "start";
  }
  return now.getTime() - lapsedSince.getTime() >= LAPSE_GRACE_DAYS * DAY_MS
    ? "release"
    : "keep";
}
