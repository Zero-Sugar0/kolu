// Pure claim rules for Recall webhook inbox rows. A duplicate delivery of an
// event that is already queued or freshly processing is acknowledged. Recall
// must not see 503 for that duplicate, or retries can shut the live endpoint.

export const RECALL_EVENT_STALE_MS = 2 * 60 * 1000;

// These two events are what the Meetings page shows while the call is live.
// They are stored on the webhook request itself. Other Recall events can wait
// for the worker.
export function isLiveRecallEvent(event: unknown): boolean {
  return (
    event === "transcript.data" || event === "participant_events.chat_message"
  );
}

export function recallEventAlreadySettled(status: string | undefined): boolean {
  return status === "processed";
}

export function recallEventClaimable(
  status: string | undefined,
  updatedAt: Date | string | null | undefined,
  now: Date,
  staleMs = RECALL_EVENT_STALE_MS
): boolean {
  if (status === "pending" || status === "queued") {
    return true;
  }
  if (status !== "processing" || !updatedAt) {
    return false;
  }
  const updated =
    updatedAt instanceof Date ? updatedAt.getTime() : Date.parse(updatedAt);
  return Number.isFinite(updated) && now.getTime() - updated > staleMs;
}

export function recallWords(words: unknown): Array<{
  end_timestamp?: { relative?: number };
  start_timestamp?: { relative?: number };
  text?: string;
}> {
  return Array.isArray(words) ? words : [];
}
