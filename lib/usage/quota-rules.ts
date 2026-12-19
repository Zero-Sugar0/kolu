// Whether one more unit fits under a monthly allowance. Pure, so the edge is tested without a
// database. A plan with no allowance (limit 0, for example no plan) never fits.

export function unitFits(used: number, limit: number): boolean {
  return limit > 0 && used < limit;
}
