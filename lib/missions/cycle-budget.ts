// A cycle runs inside one workflow step, which is one request to the route. On
// Vercel a request may run at most 300 seconds, so a cycle stops at 240 seconds
// to leave room for its own saving. The nudge turn must share that same budget.

export const CYCLE_TIME_BUDGET_MS = 240 * 1000;
export const NUDGE_MIN_REMAINING_MS = 20 * 1000;

export function remainingCycleMs(
  startedAt: number,
  now: number,
  budgetMs = CYCLE_TIME_BUDGET_MS
): number {
  return Math.max(0, budgetMs - (now - startedAt));
}

export function canRunNudge(remainingMs: number): boolean {
  return remainingMs >= NUDGE_MIN_REMAINING_MS;
}
