export const MAX_TIMER_ATTEMPTS = 5;

export function timerRetryDecision(attempts: number): {
  deadLetter: boolean;
  retry: boolean;
} {
  if (attempts >= MAX_TIMER_ATTEMPTS) {
    return { deadLetter: true, retry: false };
  }
  return { deadLetter: false, retry: true };
}
