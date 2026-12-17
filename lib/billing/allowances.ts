// What each plan includes. The subscription pays for the teammate, so these are
// a slice of the price, not the minutes a call-only product would sell.
// Calls past the included minutes are $0.10 each, which covers Deepgram's
// voice agent and Twilio. Meeting hours are priced from the $1.11 it costs us
// for an hour with Recall, so the included time stays small.

export type PlanId = "starter" | "growth" | "business";

export const BROWSER_CREDIT_USD: Record<PlanId, number> = {
  business: 30,
  growth: 15,
  starter: 5,
};

export const CALL_MINUTES: Record<PlanId, number> = {
  business: 350,
  growth: 150,
  starter: 50,
};

export const CALL_OVERAGE_USD = 0.1;

// Charged per unit once a plan's included amount is used up.
// Browser time past the included amount: $0.10 an hour. Metered per minute.
export const BROWSER_OVERAGE_USD_PER_HOUR = 0.1;
export const BROWSER_OVERAGE_USD_PER_MINUTE = BROWSER_OVERAGE_USD_PER_HOUR / 60;
export const MEETING_OVERAGE_USD_PER_HOUR = 1.8;

// Chat messages and mission cycles each month. PROVISIONAL: sized from the
// unit costs in lib/usage/rates.ts, so that model spend stays well under each
// plan's price. Replace with real model prices and measured usage.
export const CHAT_MESSAGES: Record<PlanId, number> = {
  business: 1000,
  growth: 300,
  starter: 100,
};

export const MISSION_CYCLES: Record<PlanId, number> = {
  business: 200,
  growth: 60,
  starter: 20,
};

// Shown on the pricing page. Not enforced yet: automation runs and Composio tool calls
// are not counted or capped. Growth and Business numbers are provisional.
export const AUTOMATIONS_PER_MONTH: Record<PlanId, number> = {
  business: 2000,
  growth: 1000,
  starter: 300,
};

export const COMPOSIO_TOOL_CALLS_PER_MONTH: Record<PlanId, number> = {
  business: 100_000,
  growth: 30_000,
  starter: 10_000,
};

// Until a subscription is stored, the included amounts are Starter's.
export function includedChatMessages(plan: PlanId | null) {
  return CHAT_MESSAGES[plan ?? "starter"];
}

export function includedMissionCycles(plan: PlanId | null) {
  return MISSION_CYCLES[plan ?? "starter"];
}

export const MEETING_HOURS: Record<PlanId, number> = {
  business: 12,
  growth: 6,
  starter: 2,
};

export function includedCallMinutes(plan: PlanId | null) {
  return CALL_MINUTES[plan ?? "starter"];
}

export function includedMeetingHours(plan: PlanId | null) {
  return MEETING_HOURS[plan ?? "starter"];
}

// Splits this usage into the part inside the included amount and the part past it.
export function splitIncluded(
  usedAmount: number,
  addingAmount: number,
  includedAmount: number
) {
  const room = Math.max(0, includedAmount - Math.max(0, usedAmount));
  const included = Math.min(Math.max(0, addingAmount), room);
  return { included, overage: Math.max(0, addingAmount) - included };
}

// Minutes already counted this month, plus the minutes on the call that just
// ended. Included minutes stop at the plan. The rest is the $0.10 charge.
export function splitCallMinutes(
  usedMinutes: number,
  addingMinutes: number,
  includedMinutes: number
) {
  const room = Math.max(0, includedMinutes - Math.max(0, usedMinutes));
  const included = Math.min(Math.max(0, addingMinutes), room);
  return { included, overage: Math.max(0, addingMinutes) - included };
}
