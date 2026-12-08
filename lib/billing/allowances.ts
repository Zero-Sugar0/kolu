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

// Chat messages and mission cycles each month. Each message costs about $0.003
// and each mission cycle about $0.015, so these stay well inside the price.
export const CHAT_MESSAGES: Record<PlanId, number> = {
  business: 10_000,
  growth: 3000,
  starter: 1000,
};

export const MISSION_CYCLES: Record<PlanId, number> = {
  business: 3000,
  growth: 1000,
  starter: 300,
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
