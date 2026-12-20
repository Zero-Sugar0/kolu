// Deterministic calculations for the agent. The model is unreliable at arithmetic across many rows, so
// sums, variances, ratios and matches are done here, in code. Pure, so every operation is tested.

export const MAX_ROWS = 5000;

export type Keyed = { amount: number; key: string };

const round2 = (value: number) =>
  Math.round((value + Number.EPSILON) * 100) / 100;

export function sum(values: number[]): number {
  return round2(values.reduce((total, value) => total + value, 0));
}

// The change from one value to another, as a percentage. Null when the starting value is zero.
export function percentChange(from: number, to: number): number | null {
  if (from === 0) {
    return null;
  }
  return round2(((to - from) / Math.abs(from)) * 100);
}

// A divided by B. Null when B is zero, so a zero denominator is never reported as a number.
export function ratio(numerator: number, denominator: number): number | null {
  if (denominator === 0) {
    return null;
  }
  return round2(numerator / denominator);
}

export function variance(
  actual: number,
  expected: number
): { difference: number; percent: number | null } {
  return {
    difference: round2(actual - expected),
    percent: percentChange(expected, actual),
  };
}

// Totals per key, largest first.
export function groupSum(rows: Keyed[]): { key: string; total: number }[] {
  const totals = new Map<string, number>();
  for (const row of rows) {
    totals.set(row.key, (totals.get(row.key) ?? 0) + row.amount);
  }
  return [...totals.entries()]
    .map(([key, total]) => ({ key, total: round2(total) }))
    .sort((a, b) => b.total - a.total);
}

// Rows whose amount is above or below a threshold.
export function flagRows(
  rows: Keyed[],
  op: "above" | "below",
  threshold: number
): Keyed[] {
  return rows.filter((row) =>
    op === "above" ? row.amount > threshold : row.amount < threshold
  );
}

// Matches each left row to a right row with the same key. Reports matches within a tolerance, matches
// outside it, and rows on either side with no partner.
export function matchRows(left: Keyed[], right: Keyed[], tolerance: number) {
  const rightByKey = new Map<string, Keyed[]>();
  for (const row of right) {
    rightByKey.set(row.key, [...(rightByKey.get(row.key) ?? []), row]);
  }
  const matched: { key: string; difference: number }[] = [];
  const mismatched: { key: string; difference: number }[] = [];
  const unmatchedLeft: Keyed[] = [];
  const usedRight = new Set<Keyed>();
  for (const row of left) {
    const candidates = (rightByKey.get(row.key) ?? []).filter(
      (candidate) => !usedRight.has(candidate)
    );
    if (candidates.length === 0) {
      unmatchedLeft.push(row);
      continue;
    }
    // Pair with the candidate closest in amount, so an exact match is never lost to an earlier row.
    const partner = candidates.reduce((best, candidate) =>
      Math.abs(candidate.amount - row.amount) <
      Math.abs(best.amount - row.amount)
        ? candidate
        : best
    );
    usedRight.add(partner);
    const difference = round2(row.amount - partner.amount);
    (Math.abs(difference) <= tolerance ? matched : mismatched).push({
      difference,
      key: row.key,
    });
  }
  const unmatchedRight = right.filter((row) => !usedRight.has(row));
  return { matched, mismatched, unmatchedLeft, unmatchedRight };
}

export function assertSize(count: number): void {
  if (count > MAX_ROWS) {
    throw new Error(`Too many rows: ${count}. The limit is ${MAX_ROWS}.`);
  }
}
