// Rules that keep a mission's plan achievable and its progress real. Pure, so they are
// testable. Used by the plan tool, the cycle, and the stall escalation.

export const STALL_LIMIT = 2;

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
}): boolean {
  return input.openSteps > 0 && !input.advanced && !input.done;
}

export function nextStallCount(previous: number, advanced: boolean): number {
  return advanced ? 0 : previous + 1;
}

export function isStalled(count: number): boolean {
  return count >= STALL_LIMIT;
}
