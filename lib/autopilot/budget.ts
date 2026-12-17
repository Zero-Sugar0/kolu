// The autopilot's spending limit. Pure, so the rules are tested. The rates are estimates, in US cents
// per million tokens; tune them to the model's real prices. A budget of zero means none is set, and
// an autopilot with no budget does not run.

export const RATE_INPUT_CENTS_PER_MILLION = 100;
export const RATE_OUTPUT_CENTS_PER_MILLION = 400;

export function estimateCostCents(
  usage: { inputTokens?: number; outputTokens?: number } | undefined
): number {
  const input = usage?.inputTokens ?? 0;
  const output = usage?.outputTokens ?? 0;
  const cents =
    (input * RATE_INPUT_CENTS_PER_MILLION +
      output * RATE_OUTPUT_CENTS_PER_MILLION) /
    1_000_000;
  return Math.ceil(cents);
}

export function budgetDecision(input: {
  budgetCents: number;
  spentCents: number;
}): { allowed: boolean; reason: string } {
  if (input.budgetCents <= 0) {
    return {
      allowed: false,
      reason: "No budget is set. Set one before the autopilot runs.",
    };
  }
  if (input.spentCents >= input.budgetCents) {
    return {
      allowed: false,
      reason: "The budget is used up. Raise it to continue.",
    };
  }
  return { allowed: true, reason: "Within budget." };
}
