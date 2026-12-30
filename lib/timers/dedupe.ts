import { createHash } from "node:crypto";

// Two identical timerSet calls within this window reuse the first reminder.
export const TIMER_DEDUPE_WINDOW_MS = 3 * 60 * 1000;

export function normalizeTimerText(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

export function deriveTimerIdempotencyKey(input: {
  chatId?: string;
  delaySeconds: number;
  kind: string;
  label: string;
  payload: string;
  userId: string;
}): string {
  const fireBucket = Math.round(
    (Date.now() + input.delaySeconds * 1000) / TIMER_DEDUPE_WINDOW_MS
  );
  const digest = createHash("sha256")
    .update(
      [
        input.userId,
        input.chatId ?? "",
        input.kind,
        normalizeTimerText(input.label),
        normalizeTimerText(input.payload),
        String(fireBucket),
      ].join("\n")
    )
    .digest("hex")
    .slice(0, 40);
  return `auto:${digest}`;
}

export function timersMatchForDedupe(
  existing: {
    chatId?: string | null;
    fireAt?: Date | null;
    kind: string;
    label: string;
    payload: string;
    status: string;
  },
  incoming: {
    chatId?: string;
    fireAt: Date;
    kind: string;
    label: string;
    payload: string;
  }
): boolean {
  if (existing.status !== "scheduled" && existing.status !== "scheduling") {
    return false;
  }
  if ((existing.chatId ?? null) !== (incoming.chatId ?? null)) {
    return false;
  }
  if (existing.kind !== incoming.kind) {
    return false;
  }
  if (
    normalizeTimerText(existing.label) !== normalizeTimerText(incoming.label)
  ) {
    return false;
  }
  if (
    normalizeTimerText(existing.payload) !==
    normalizeTimerText(incoming.payload)
  ) {
    return false;
  }
  if (!existing.fireAt) {
    return false;
  }
  return (
    Math.abs(existing.fireAt.getTime() - incoming.fireAt.getTime()) <=
    TIMER_DEDUPE_WINDOW_MS
  );
}
