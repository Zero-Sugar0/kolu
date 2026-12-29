// When a finished meeting or call is due a follow-up, and how long to wait first.
// Pure, so the rules can be tested without the database or the queue.

// Wait this long after the interaction ends before the follow-up runs. The transcript
// and the call record can still be settling, and the wait lets them finish.
export const FOLLOWUP_DELAY_SECONDS = 180;
export const MAX_FOLLOWUP_ATTEMPTS = 5;

export type FollowupSource =
  | { kind: "meeting"; id: string }
  | { kind: "call"; id: string };

export function followupKey(source: FollowupSource): string {
  return `${source.kind}:${source.id}`;
}

export function parseFollowupKey(key: string): FollowupSource | null {
  const [kind, id] = key.split(":");
  if ((kind === "meeting" || kind === "call") && id) {
    return { id, kind };
  }
  return null;
}

export function meetingHasEnded(status: string): boolean {
  return status === "done" || status === "fatal";
}

// A meeting is due a follow-up once it has ended and something was said.
// Fatal meetings with transcript lines are included: the conversation still happened.
export function meetingNeedsFollowup(input: {
  status: string;
  transcriptLines: number;
}): boolean {
  return meetingHasEnded(input.status) && input.transcriptLines > 0;
}

export const EMPTY_TRANSCRIPT_WAIT_MS = 24 * 60 * 60 * 1000;
export const NO_TRANSCRIPT_REASON = "No transcript captured.";
export const WAITING_TRANSCRIPT_REASON = "Waiting for a transcript.";
export const NO_CONVERSATION_REASON =
  "The call had no conversation to follow up.";

// A call is due a follow-up only when it was answered and talked for a while.
// Missed, busy and failed calls have no conversation to follow up on.
export function callNeedsFollowup(input: {
  durationSeconds: number;
  messageCount?: number;
  status: string;
  transcriptLines?: number;
}): boolean {
  if (input.status !== "completed") {
    return false;
  }
  return (
    input.durationSeconds > 0 ||
    (input.transcriptLines ?? 0) > 0 ||
    (input.messageCount ?? 0) > 0
  );
}

// End-of-call notices that the later digest replaces. Missed inbound calls still
// notify, because there is no conversation digest for them.
export function shouldSuppressCallEndNotice(input: {
  durationSeconds: number;
  status: string;
}): boolean {
  return callNeedsFollowup(input);
}
