// The rules for the waiting line. Pure, so they can be tested without the database or Twilio.

// The Twilio queue every business's waiting callers use.
export const QUEUE_NAME = "inbound";
// A call counts as live for this long after it starts. It keeps a call that never reported
// its end from holding a slot forever.
export const LIVE_WINDOW_MS = 3 * 60 * 60 * 1000;
// Our own ceiling across all businesses. Keep it under the Deepgram limit for the project.
export const DEFAULT_LIVE_LIMIT = 40;

// The queue is off unless VOICE_QUEUE is set to 1. Until then every call takes the old path.
export function queueEnabled(value: string | undefined): boolean {
  return value === "1";
}

export function liveLimit(value: string | undefined): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : DEFAULT_LIVE_LIMIT;
}

export function hasCapacity(live: number, limit: number): boolean {
  return live < limit;
}

// Waiting callers are served in the order they called.
export function oldestFirst<T extends { startedAt: Date }>(rows: T[]): T[] {
  return [...rows].sort(
    (a, b) => a.startedAt.getTime() - b.startedAt.getTime()
  );
}

// A missed inbound call: the caller reached the business, but no agent ever connected. That
// covers no answer, busy and failed lines, and a caller who hung up while waiting.
export function isMissedInbound(input: {
  claimed: boolean;
  direction: string;
  status: string;
}): boolean {
  if (input.direction !== "inbound" || input.claimed) {
    return false;
  }
  return ["no_answer", "busy", "failed", "completed", "canceled"].includes(
    input.status
  );
}
