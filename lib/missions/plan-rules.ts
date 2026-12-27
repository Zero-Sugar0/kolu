// Rules that keep a mission's plan achievable and its progress real. Pure, so they are
// testable. Used by the plan tool, the cycle, and the stall escalation.

export const STALL_LIMIT = 2;

// A stalled plan is retried this many times before the mission fails. Each retry waits longer than the last,
// starting at STALL_RETRY_BASE_MINUTES, so a plan that is blocked for a while gets room to recover.
export const STALL_RETRY_LIMIT = 2;
export const STALL_RETRY_BASE_MINUTES = 30;

const normalise = (text: string) =>
  text.trim().toLowerCase().replace(/\s+/g, " ");

// Why a set of plan steps cannot be used, or null when it can. A plan must fit the
// cycles that are left, and must not repeat itself.
export function validatePlanSteps(
  steps: string[],
  cyclesLeft: number
): string | null {
  if (steps.length === 0) {
    return "A plan needs at least one step.";
  }
  if (steps.length > cyclesLeft) {
    return `The plan has ${steps.length} steps but only ${cyclesLeft} cycle(s) are left. Combine steps so that each cycle can finish at least one, then try again.`;
  }
  const seen = new Set<string>();
  for (const step of steps) {
    const key = normalise(step);
    if (seen.has(key)) {
      return `Two steps say the same thing: "${step}". Each step must be a different piece of work.`;
    }
    seen.add(key);
  }
  return null;
}

// A cycle must advance its plan: finish a step, or say what is blocking it. A cycle that
// does neither counts as a stall.
export function needsNudge(input: {
  advanced: boolean;
  done: boolean;
  openSteps: number;
  queuedApprovals?: number;
}): boolean {
  return (
    input.openSteps > 0 &&
    !input.advanced &&
    !input.done &&
    (input.queuedApprovals ?? 0) === 0
  );
}

// Waiting for the owner is progress: the action cannot finish until they decide.
export function cycleMadeProgress(input: {
  advanced: boolean;
  done: boolean;
  queuedApprovals: number;
}): boolean {
  return input.advanced || input.done || input.queuedApprovals > 0;
}

export function nextStallCount(previous: number, advanced: boolean): number {
  return advanced ? 0 : previous + 1;
}

export function isStalled(count: number): boolean {
  return count >= STALL_LIMIT;
}

// The wait before the next retry of a stalled plan, in minutes, or null when the retries are used up and the
// mission should fail as before.
export function stallRetryWait(retriesUsed: number): number | null {
  if (retriesUsed >= STALL_RETRY_LIMIT) {
    return null;
  }
  return STALL_RETRY_BASE_MINUTES * 2 ** retriesUsed;
}
