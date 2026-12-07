// What each billable action costs us, in USD. These are estimates from the provider
// rates (chat model, Deepgram, Twilio, Recall.ai), used to show usage. Prices are set
// separately.
export const USAGE_KINDS = [
  "chat_message",
  "mission_cycle",
  "voice_minute",
  "meeting_hour",
  "browser_minute",
] as const;

export type UsageKind = (typeof USAGE_KINDS)[number];

export const UNIT_COST_USD: Record<UsageKind, number> = {
  browser_minute: 0.001,
  chat_message: 0.003,
  meeting_hour: 1.11,
  mission_cycle: 0.015,
  voice_minute: 0.089,
};

export function estimatedCostUsd(kind: UsageKind, quantity: number) {
  return UNIT_COST_USD[kind] * quantity;
}

// What a Forge call costs the customer: twice what the provider charges us, with a
// 1 cent minimum so tiny lookups still cover their share of the platform.
export const FORGE_MARKUP = 2;
export const FORGE_MIN_CHARGE_USD = 0.01;

export function forgeCustomerPriceUsd(providerCostUsd: number) {
  return Math.max(FORGE_MIN_CHARGE_USD, FORGE_MARKUP * providerCostUsd);
}
