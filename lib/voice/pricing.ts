// Prices for phone numbers. Twilio's cost plus our markup, in cents.

export const DEFAULT_MARKUP_CENTS = 25;
// Used only when Twilio's price cannot be read. Most US local numbers cost
// $1.15 a month.
export const FALLBACK_BASE_CENTS = 115;

export function priceWithMarkup(
  baseCents: number,
  markupCents: number
): number {
  return Math.round(baseCents) + Math.max(0, Math.round(markupCents));
}

export function markupFromEnv(value: string | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0
    ? Math.round(parsed)
    : DEFAULT_MARKUP_CENTS;
}
