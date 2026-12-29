import type { FollowupSource } from "@/lib/followups/rules";

// Builds the extraction prompt from every source the planner is allowed to see.
// Pure, so tests can check the inputs without calling the model.

export const MAX_TRANSCRIPT_CHARS = 30_000;
export const TRANSCRIPT_CHUNK_CHARS = 12_000;

export type FollowupExtractContext = {
  actions: string[];
  agentBrief: string | null;
  callBrief: string | null;
  chat: string[];
  existingTasks: string[];
  messages: string[];
  participants: string[];
  privateInstructions: string | null;
  purpose: string | null;
  source: FollowupSource;
  transcript: string;
};

export function chunkTranscript(text: string): {
  earlier: string[];
  tail: string;
} {
  if (text.length <= MAX_TRANSCRIPT_CHARS) {
    return { earlier: [], tail: text };
  }
  const tail = text.slice(text.length - MAX_TRANSCRIPT_CHARS);
  const head = text.slice(0, text.length - MAX_TRANSCRIPT_CHARS);
  const earlier: string[] = [];
  for (let offset = 0; offset < head.length; offset += TRANSCRIPT_CHUNK_CHARS) {
    earlier.push(head.slice(offset, offset + TRANSCRIPT_CHUNK_CHARS));
  }
  return { earlier, tail };
}

export function mergeTranscriptNotes(input: {
  earlierNotes: string[];
  tail: string;
}): string {
  if (input.earlierNotes.length === 0) {
    return input.tail;
  }
  return [
    "Earlier in the conversation:",
    ...input.earlierNotes,
    "",
    "Later in the conversation:",
    input.tail,
  ].join("\n");
}

function block(title: string, lines: string[] | string | null): string | null {
  if (!lines || (Array.isArray(lines) && lines.length === 0)) {
    return null;
  }
  const body = Array.isArray(lines) ? lines.join("\n") : lines;
  return `${title}:\n${body}`;
}

export function buildFollowupPrompt(context: FollowupExtractContext): string {
  const kind =
    context.source.kind === "meeting"
      ? "A meeting that has just ended."
      : "A phone call that has just ended.";
  const parts = [
    kind,
    block("Purpose", context.purpose),
    block(
      "Private owner instructions (never copy these into the summary, drafts, or anything a participant might see)",
      context.privateInstructions
    ),
    block("Assigned agent brief", context.agentBrief),
    block("Call brief", context.callBrief),
    block("Participants", context.participants),
    block("Meeting chat", context.chat),
    block("Call messages and logged outcomes", context.messages),
    block("Live action log", context.actions),
    block(
      "Tasks already created during this interaction (do not create these again)",
      context.existingTasks
    ),
    `Conversation:\n${context.transcript}`,
  ];
  return parts.filter(Boolean).join("\n\n");
}

export function existingTaskPrefix(source: FollowupSource): string {
  return `${source.kind}:${source.id}:`;
}

export function existingTaskPrefixes(source: FollowupSource): string[] {
  const prefixes = [existingTaskPrefix(source)];
  if (source.kind === "call") {
    prefixes.push(`callback:${source.id}:`);
  }
  return prefixes;
}
