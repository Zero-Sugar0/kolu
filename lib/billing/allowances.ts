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
