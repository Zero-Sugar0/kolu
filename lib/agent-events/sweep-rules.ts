// A trigger event is tried this many times before it stays failed.
export const MAX_EVENT_ATTEMPTS = 5;
// A pending, queued or failed event that has not moved for this long is queued
// again by the sweeper.
export const SWEEP_AFTER_MS = 10 * 60 * 1000;
// A claimed event may be taken again only after this long. The sweeper uses the
// same window, so it cannot requeue a durable run that is still alive.
export const EVENT_STALE_CLAIM_MS = 2 * 60 * 60 * 1000;
export const STALE_PROCESSING_MS = EVENT_STALE_CLAIM_MS;

export function eventIsSweepable(
  row: {
    attempts: number;
    status: string;
    updatedAt: Date;
  },
  now: Date
): boolean {
  if (row.attempts >= MAX_EVENT_ATTEMPTS) {
    return false;
  }
  const age = now.getTime() - row.updatedAt.getTime();
  if (age < SWEEP_AFTER_MS) {
    return false;
  }
  if (
    row.status === "pending" ||
    row.status === "queued" ||
    row.status === "failed"
  ) {
    return true;
  }
  return row.status === "processing" && age >= STALE_PROCESSING_MS;
}

export function processingEventIsStale(updatedAt: Date, now: Date): boolean {
  return now.getTime() - updatedAt.getTime() >= EVENT_STALE_CLAIM_MS;
}

export function canRetryTriggerEvent(
  row: { status: string; updatedAt: Date },
  now: Date
): boolean {
  if (row.status === "failed" || row.status === "halted") {
    return true;
  }
  return (
    row.status === "processing" && processingEventIsStale(row.updatedAt, now)
  );
}
