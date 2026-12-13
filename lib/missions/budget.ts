// Upstash allows 1,000 steps per run. A run is continued in a new run before it
// reaches the budget, checked between cycles. A cycle can add steps after that check,
// so the budget leaves room for one cycle's worth.

export const DEFAULT_STEP_BUDGET = 700;
// Most approvals one cycle may queue. Each approval costs about five steps.
export const MAX_APPROVALS_PER_CYCLE = 10;
// Steps a single cycle may add after the budget check: planning, the cycle itself,
// and its approvals. An estimate, checked by budget.test.ts.
export const CYCLE_STEP_ALLOWANCE = 40 + MAX_APPROVALS_PER_CYCLE * 5;
const PLATFORM_LIMIT = 1000;
const MAX_CONFIGURABLE_BUDGET = PLATFORM_LIMIT - CYCLE_STEP_ALLOWANCE - 10;

// MISSION_STEP_BUDGET lowers the budget for a staging test of continuation.
export function resolveStepBudget(raw: string | undefined): number {
  const value = Number(raw);
  if (!raw || !Number.isFinite(value)) {
    return DEFAULT_STEP_BUDGET;
  }
  return Math.min(MAX_CONFIGURABLE_BUDGET, Math.max(20, Math.floor(value)));
}
