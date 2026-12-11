// Rules for claiming, retrying and deferring a follow-up. Pure, so they can be tested
// without the database. The database applies these decisions.

// A running follow-up that has not been touched for this long is treated as abandoned
// (its worker died), so a retry may take it over.
export const LEASE_MS = 5 * 60_000;

// Wait this long after the last transcript change before planning, so a meeting whose
// transcript is still arriving is not planned half-finished.
export const TRANSCRIPT_SETTLE_MS = 60_000;

// How many times a follow-up may be deferred for a settling transcript, and the wait
// between tries.
export const MAX_DEFERRALS = 5;
export const DEFER_SECONDS = 60;

export function canClaim(
  row: { status: string; updatedAt: Date },
  now: Date
): boolean {
  if (row.status === "queued") {
    return true;
  }
  return (
    row.status === "running" &&
    now.getTime() - row.updatedAt.getTime() >= LEASE_MS
  );
}

export function transcriptSettling(lastChangedAt: Date, now: Date): boolean {
  return now.getTime() - lastChangedAt.getTime() < TRANSCRIPT_SETTLE_MS;
}

// Steps that were started but never recorded as finished. The previous run may have
// created them before it died, so a retry must not create them again.
export function unconfirmedSteps(
  started: number[],
  completed: number[]
): number[] {
  const done = new Set(completed);
  return started.filter((index) => !done.has(index));
}
