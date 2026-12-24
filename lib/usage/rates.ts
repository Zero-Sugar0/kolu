// What each billable action costs us, in USD. These are estimates from the provider
// rates (chat model, Deepgram, Twilio, Recall.ai), used to show usage. Prices are set
// separately.
export const USAGE_KINDS = [
  "chat_message",
  "mission_cycle",
  "voice_minute",
  "call_overage",
  "meeting_hour",
  "browser_minute",
  "browser_overage",
  "catalog_call",
  "catalog_overage",
  "extra_number",
  "app_call",
  "automation",
] as const;

export type UsageKind = (typeof USAGE_KINDS)[number];

export const UNIT_COST_USD: Record<UsageKind, number> = {
  // Counted against the plan, not charged per unit: the monthly allowance is the limit.
  app_call: 0,
  automation: 0,
  browser_minute: 0.001,
  browser_overage: 0.001,
  call_overage: 0.1,
  catalog_call: 0.01,
  // An overage call is billed at the owner's 2x price, so this matches a catalog call.
  catalog_overage: 0.01,
  // Provisional. Assumes a capable model at about $25 per million tokens and a
  // chat turn of about 6,600 tokens with its context ($0.165). Replace with the
  // real model price and measured token counts.
  chat_message: 0.165,
  // Each extra number is its own price plus the $0.25 fee. The estimate is the fee.
  extra_number: 0.25,
  meeting_hour: 1.11,
  // Provisional. Assumes about 12,000 tokens per cycle at $25 per million ($0.30).
  mission_cycle: 0.3,
  voice_minute: 0.089,
};

export function estimatedCostUsd(kind: UsageKind, quantity: number) {
  return UNIT_COST_USD[kind] * quantity;
}

// What a catalog call costs the customer: exactly twice what the provider charges us,
// with no minimum and no fee. Forge and Reach both use this. The agent is shown this
// price, never our wallet.
export const FORGE_MARKUP = 2;
// Included Forge and Reach credit per month, by plan. Overage is billed at the 2x price.
export const CATALOG_CREDIT_USD: Record<
  "starter" | "growth" | "business",
  number
> = {
  business: 150,
  growth: 50,
  starter: 15,
};
// A call starts only while at least this much of the included credit is left. This
// limits starting a call. It is not a minimum charge.
const CATALOG_MIN_RESERVE_USD = 0.01;

export function forgeCustomerPriceUsd(providerCostUsd: number) {
  return FORGE_MARKUP * providerCostUsd;
}

// Customer charge for one catalog call. A free or failed call that cost us nothing
// does not spend the included credit.
export function catalogCustomerChargeUsd(providerCostUsd: number | null) {
  if (providerCostUsd === null || !(providerCostUsd > 0)) {
    return 0;
  }
  return forgeCustomerPriceUsd(providerCostUsd);
}

// Largest provider cost this call may incur without passing the credit still left.
// Null means the included credit is already used up.
export function catalogProviderCap(remainingUsd: number, askedUsd: number) {
  if (!(remainingUsd >= CATALOG_MIN_RESERVE_USD)) {
    return null;
  }
  return Math.min(askedUsd, remainingUsd / FORGE_MARKUP);
}
