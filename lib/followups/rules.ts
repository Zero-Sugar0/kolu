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
  chatLines?: number;
  status: string;
  transcriptLines: number;
}): boolean {
  return (
    meetingHasEnded(input.status) &&
    meetingHasConversationContent({
      chatLines: input.chatLines,
      transcriptLines: input.transcriptLines,
    })
  );
}

// Extraction and skip decisions use conversation content, not duration alone.
export function meetingHasConversationContent(input: {
  chatLines?: number;
  transcriptLines: number;
}): boolean {
  return input.transcriptLines > 0 || (input.chatLines ?? 0) > 0;
}

export function callHasConversationContent(input: {
  messageCount?: number;
  transcript?: unknown;
  transcriptLines?: number;
}): boolean {
  const transcriptLines =
    input.transcriptLines ?? conversationCount(input.transcript);
  return transcriptLines > 0 || (input.messageCount ?? 0) > 0;
}

export const NO_CONTENT_REASON =
  "There was no transcript, call messages, or meeting chat to follow up on.";

export const EMPTY_TRANSCRIPT_WAIT_MS = 24 * 60 * 60 * 1000;
export const NO_TRANSCRIPT_REASON = "No transcript captured.";
export const WAITING_TRANSCRIPT_REASON = "Waiting for a transcript.";
export const NO_CONVERSATION_REASON =
  "The call had no conversation to follow up.";

export function conversationCount(value: unknown): number {
  return Array.isArray(value) ? value.length : 0;
}

// A completed call needs a follow-up when it has a duration, a transcript, or
// logged messages. Missed, busy and failed calls have no conversation.
export function callHasConversation(input: {
  durationSeconds: number;
  messageCount?: number;
  status: string;
  transcript?: unknown;
  transcriptLines?: number;
  voicemail?: boolean;
}): boolean {
  if (input.voicemail) {
    return false;
  }
  if (input.status !== "completed") {
    return false;
  }
  const transcriptLines =
    input.transcriptLines ?? conversationCount(input.transcript);
  return (
    input.durationSeconds > 0 ||
    transcriptLines > 0 ||
    (input.messageCount ?? 0) > 0
  );
}

export function callNeedsFollowup(input: {
  durationSeconds: number;
  messageCount?: number;
  status: string;
  transcript?: unknown;
  transcriptLines?: number;
}): boolean {
  return callHasConversation(input);
}

// End-of-call notices that the later digest replaces. Missed inbound calls still
// notify, because there is no conversation digest for them.
export function shouldSuppressCallEndNotice(input: {
  durationSeconds: number;
  messageCount?: number;
  status: string;
  transcript?: unknown;
  transcriptLines?: number;
  voicemail?: boolean;
}): boolean {
  return callHasConversation(input);
}
