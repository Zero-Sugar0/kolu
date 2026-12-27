// A crash retry must reuse a finished cycle. A stall retry saved a wait, so the
// next call after that wait has to plan again.
export function shouldReplaySavedCycle(
  saved: {
    retryWaitMinutes?: number;
  } | null
): boolean {
  return Boolean(saved) && saved?.retryWaitMinutes === undefined;
}

export function nextCycleAttempt(
  saved: {
    attempt?: number;
    retryWaitMinutes?: number;
  } | null
): number {
  if (!saved || saved.retryWaitMinutes === undefined) {
    return 1;
  }
  return (saved.attempt && saved.attempt > 0 ? saved.attempt : 1) + 1;
}
