// What each billable action costs us, in USD. These are estimates from the provider
// rates (chat model, Deepgram, Twilio, Recall.ai), used to show usage. Prices are set
// separately.
export const USAGE_KINDS = [
  "chat_message",
  "mission_cycle",
  "voice_minute",
  "meeting_hour",
] as const;

export type UsageKind = (typeof USAGE_KINDS)[number];

export const UNIT_COST_USD: Record<UsageKind, number> = {
  chat_message: 0.003,
  meeting_hour: 1.11,
  mission_cycle: 0.015,
  voice_minute: 0.089,
};

export function estimatedCostUsd(kind: UsageKind, quantity: number) {
  return UNIT_COST_USD[kind] * quantity;
}
