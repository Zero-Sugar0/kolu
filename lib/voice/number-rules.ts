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
