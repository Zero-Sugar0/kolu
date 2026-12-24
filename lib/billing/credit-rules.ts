import { chatModels, type ModelTier } from "@/lib/ai/models";
import type { PlanId } from "@/lib/billing/plans";

// Chat credits. Each model's tier comes from its entry in lib/ai/models.ts, so adding a
// model means adding one line there. See docs/billing/chat-credits.md.
// A model with no tier is not on any plan (default deny).

export const PLAN_CREDITS: Record<PlanId, number> = {
  business: 10_000,
  growth: 5000,
  starter: 2000,
};

// Missions are charged per model step, at the mission model's tier, the same as chat.
// A cycle costs the sum of its steps. The creation estimate assumes this many steps a cycle,
// a planning figure until real missions are measured.
export const MISSION_ESTIMATE_STEPS_PER_CYCLE = 3;

const MINUTES_PER_MONTH = 60 * 24 * 30;

export function missionCreditEstimate(input: {
  cycleEveryMinutes: number;
  maxCycles: number;
  modelId: string;
}): {
  creditsPerCycle: number;
  creditsPerStep: number;
  cycles: number;
  totalCredits: number;
} {
  const creditsPerStep = creditCostFor(input.modelId) ?? 0;
  const cycles = Math.min(
    input.maxCycles,
    Math.floor(MINUTES_PER_MONTH / input.cycleEveryMinutes)
  );
  const creditsPerCycle = creditsPerStep * MISSION_ESTIMATE_STEPS_PER_CYCLE;
  return {
    creditsPerCycle,
    creditsPerStep,
    cycles,
    totalCredits: creditsPerCycle * cycles,
  };
}

// Estimated cost of one credit, recorded next to each charge. Matches the worst-case
// cheap-model message in lib/usage/rates.ts reasoning (about $0.025).
export const CREDIT_COST_USD = 0.025;

// Credits per message or model step, by tier. The multiplier shown in the model
// selector is this number.
export const TIER_CREDITS: Record<ModelTier, number> = {
  cheap: 1,
  frontier: 27,
  mid: 7,
  premium: 14,
};

// Which tiers each plan can use.
export const PLAN_TIERS: Record<PlanId, ModelTier[]> = {
  business: ["cheap", "mid", "premium", "frontier"],
  growth: ["cheap", "mid", "premium"],
  starter: ["cheap", "mid"],
};

const TIER_OF: Record<string, ModelTier> = Object.fromEntries(
  chatModels.flatMap((model) => (model.tier ? [[model.id, model.tier]] : []))
);

export function tierOf(modelId: string): ModelTier | null {
  return TIER_OF[modelId] ?? null;
}

export function creditCostFor(modelId: string): number | null {
  const tier = tierOf(modelId);
  return tier ? TIER_CREDITS[tier] : null;
}

// The label shown next to a model in the selector, e.g. "7×". Cheap models have none.
export function creditMultiplierLabel(modelId: string): string | null {
  const credits = creditCostFor(modelId);
  return credits && credits > 1 ? `${credits}×` : null;
}

export function modelAllowedOnPlan(modelId: string, plan: PlanId): boolean {
  const tier = tierOf(modelId);
  return tier !== null && PLAN_TIERS[plan].includes(tier);
}

// Credits run on the owner's billing cycle: from the day the subscription started to
// its next renewal. Polar sends both dates, so a subscriber who starts on the 20th
// gets their credits on the 20th, and the pool resets on the 20th each month.
// Without a subscription there is no cycle, so there are no credits.
export type BillingPeriod = { periodStart: Date; resetsAt: Date };

// The date `months` calendar months before `date`, in UTC. A day that does not exist in
// the earlier month is clamped to that month's last day (31 March minus one month is
// 28 February, not 3 March).
export function monthsBefore(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() - months;
  const targetYear = year + Math.floor(month / 12);
  const targetMonth = ((month % 12) + 12) % 12;
  const lastDay = new Date(
    Date.UTC(targetYear, targetMonth + 1, 0)
  ).getUTCDate();
  const day = Math.min(date.getUTCDate(), lastDay);
  return new Date(
    Date.UTC(
      targetYear,
      targetMonth,
      day,
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
      date.getUTCMilliseconds()
    )
  );
}

// The cycle for a subscriber. Polar's start date is used when we have it. A row stored
// before starts were recorded gets the start one month before the renewal, which is
// the same length as a monthly cycle. With no renewal date there is no cycle.
export function billingPeriod(
  periodStart: Date | null,
  periodEnd: Date | null
): BillingPeriod | null {
  if (!periodEnd) {
    return null;
  }
  return {
    periodStart: periodStart ?? monthsBefore(periodEnd, 1),
    resetsAt: periodEnd,
  };
}
