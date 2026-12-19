// Which due autopilots the scheduler runs this hour. The ones that have waited longest go first, and
// owners without an active plan are skipped. Pure, so the order and the skip are tested.

export type DueCandidate = {
  id: string;
  lastRunAt: Date | null;
  userId: string;
};

// Plans are checked one candidate at a time, in order, and only until the limit is met. A long run of
// owners without a plan cannot push eligible autopilots out of the hour.
export async function pickDue(
  candidates: DueCandidate[],
  isEntitled: (userId: string) => Promise<boolean>,
  limit: number
): Promise<DueCandidate[]> {
  const ordered = [...candidates].sort((a, b) => {
    const at = a.lastRunAt ? a.lastRunAt.getTime() : Number.NEGATIVE_INFINITY;
    const bt = b.lastRunAt ? b.lastRunAt.getTime() : Number.NEGATIVE_INFINITY;
    if (at === bt) {
      return 0;
    }
    return at < bt ? -1 : 1;
  });
  const picked: DueCandidate[] = [];
  for (const candidate of ordered) {
    if (picked.length >= limit) {
      break;
    }
    // biome-ignore lint/performance/noAwaitInLoops: the order matters; the scan stops at the limit
    if (await isEntitled(candidate.userId)) {
      picked.push(candidate);
    }
  }
  return picked;
}
