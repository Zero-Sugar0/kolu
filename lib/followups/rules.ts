// When a finished meeting or call is due a follow-up, and how long to wait first.
// Pure, so the rules can be tested without the database or the queue.

// Wait this long after the interaction ends before the follow-up runs. The transcript
// and the call record can still be settling, and the wait lets them finish.
export const FOLLOWUP_DELAY_SECONDS = 180;

export type FollowupSource =
  | { kind: "meeting"; id: string }
  | { kind: "call"; id: string };

export function followupKey(source: FollowupSource): string {
  return `${source.kind}:${source.id}`;
}

// A meeting is due a follow-up once Recall has finished processing it and there was
// something said. Fatal or cancelled meetings never reach "done" with speech, so
// they are skipped.
export function meetingNeedsFollowup(input: {
  status: string;
  transcriptLines: number;
}): boolean {
  return input.status === "done" && input.transcriptLines > 0;
}

// A call is due a follow-up only when it was answered and talked for a while.
// Missed, busy and failed calls have no conversation to follow up on.
export function callNeedsFollowup(input: {
  durationSeconds: number;
  status: string;
}): boolean {
  return input.status === "completed" && input.durationSeconds > 0;
}
