// How long a mission cycle waits before it tries again when it was blocked for
// credits or a plan. Without a plan there is no reset date, so it looks daily.
// A reset further away is reached in daily steps.
export const MAX_BLOCKED_WAIT_MINUTES = 24 * 60;

export function minutesUntilRetry(
  resetsAt: string | null | undefined,
  now: number
): number {
  if (!resetsAt) {
    return MAX_BLOCKED_WAIT_MINUTES;
  }
  const minutes = Math.ceil((Date.parse(resetsAt) - now) / 60_000);
  return Math.min(Math.max(minutes, 1), MAX_BLOCKED_WAIT_MINUTES);
}
