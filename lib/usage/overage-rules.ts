// Usd to cents for overage meters. Pure, so the rounding is tested. Catalog overage is the
// owner's 2x price, with no fee.

// Polar meters sum whole cents, so amounts are sent in cents.
export function usdToCents(usd: number): number {
  return Math.round(usd * 100);
}
