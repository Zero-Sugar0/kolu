// A run is orphaned when its start was saved but the workflow never began: no
// "started" event carries its run id, and no older run wrote a start without one.
// The saved start time is the later of the claim and the scheduled start, so a
// mission scheduled for later is not restarted early. Pure, so it is testable.
export const ORPHAN_AFTER_MS = 10 * 60 * 1000;

export function isOrphanedRun(input: {
  claimedAt: Date;
  legacyStarts: number;
  now: Date;
  ownStarts: number;
  startAt: Date | null;
}): boolean {
  if (input.ownStarts > 0 || input.legacyStarts > 0) {
    return false;
  }
  const base = Math.max(
    input.claimedAt.getTime(),
    input.startAt?.getTime() ?? 0
  );
  return input.now.getTime() - base >= ORPHAN_AFTER_MS;
}
