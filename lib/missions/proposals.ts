// Mission proposals: when Yed should suggest a new mission from a repeated pattern, and when an unanswered
// proposal expires. Pure, so it is tested. The owner approves or declines a proposal through approvals.

export const PROPOSAL_MIN_OCCURRENCES = 3;
export const PROPOSAL_LOOKBACK_DAYS = 14;
export const PROPOSAL_EXPIRY_DAYS = 7;

export type PatternOccurrence = { key: string; at: Date };

const DAY = 24 * 60 * 60 * 1000;

// The patterns to propose now: a pattern that repeated enough times in the lookback window, with no proposal
// already open for it.
export function patternsToPropose(
  occurrences: PatternOccurrence[],
  input: { now: Date; openKeys: Set<string> }
): string[] {
  const since = input.now.getTime() - PROPOSAL_LOOKBACK_DAYS * DAY;
  const counts = new Map<string, number>();
  for (const occurrence of occurrences) {
    const at = occurrence.at.getTime();
    if (at < since || at > input.now.getTime()) {
      continue;
    }
    counts.set(occurrence.key, (counts.get(occurrence.key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .filter(
      ([key, count]) =>
        count >= PROPOSAL_MIN_OCCURRENCES && !input.openKeys.has(key)
    )
    .map(([key]) => key);
}

// A proposal nobody answered within the expiry window is closed, so the owner is not asked about it forever.
export function isProposalExpired(createdAt: Date, now: Date): boolean {
  return now.getTime() - createdAt.getTime() >= PROPOSAL_EXPIRY_DAYS * DAY;
}
