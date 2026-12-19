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

// Shown on the pricing page. These are a guard against a runaway loop, not a limit most owners reach:
// they are double the first numbers. Automation runs (one per trigger that starts a run) and app
// tool calls (one per call) are reserved against them before they run.
//
// Cost at the limit: Composio charges $0.0003 per tool call past its included calls, so Starter's
// 20,000 app calls cost us $6 at most. Automation runs are the only guard on model spend for event
// runs, which do not reserve chat credits, so their limit is kept. Growth and Business numbers are
// provisional.
export const AUTOMATIONS_PER_MONTH: Record<PlanId, number> = {
  business: 4000,
  growth: 2000,
  starter: 600,
};

export const COMPOSIO_TOOL_CALLS_PER_MONTH: Record<PlanId, number> = {
  business: 200_000,
  growth: 60_000,
  starter: 20_000,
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

// Monthly app tool calls and automation runs; each is reserved before it runs.
export function includedAppCalls(plan: PlanId | null) {
  return COMPOSIO_TOOL_CALLS_PER_MONTH[plan ?? "starter"];
}

export function includedAutomations(plan: PlanId | null) {
  return AUTOMATIONS_PER_MONTH[plan ?? "starter"];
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
