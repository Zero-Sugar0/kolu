// Decides which items the agent has already brought to the owner's attention, so it
// does not repeat itself. Pure, so the rules can be tested without a database.

// An item the owner has already been shown is left alone for this long. A task that
// is still overdue after that is shown again once a day, not every check-in.
export const RESURFACE_AFTER_MS = 24 * 3_600_000;

// Keys include the state, so a task that just went overdue counts as new.
export function taskSubject(taskId: string, state: "overdue" | "due-soon") {
  return `task:${taskId}:${state}`;
}

export function approvalSubject(approvalId: string) {
  return `approval:${approvalId}`;
}

// Keys with no record, or a record older than the resurface window, are fresh.
export function freshSubjects(
  keys: string[],
  surfacedAt: Map<string, Date>,
  now: Date
): Set<string> {
  const fresh = new Set<string>();
  for (const key of keys) {
    const at = surfacedAt.get(key);
    if (!at || now.getTime() - at.getTime() >= RESURFACE_AFTER_MS) {
      fresh.add(key);
    }
  }
  return fresh;
}
