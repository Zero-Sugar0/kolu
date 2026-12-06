// Rules for files people send through a messaging channel. Pure, so they can be
// tested without storage or a transcription service.

// The same ceiling as a single file in the web app, with room for a voice note.
export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;

export type AttachmentKind = "image" | "audio" | "file";

export function attachmentKind(input: {
  mimeType?: string;
  type?: string;
}): AttachmentKind {
  const mime = input.mimeType?.toLowerCase() ?? "";
  if (input.type === "audio" || mime.startsWith("audio/")) {
    return "audio";
  }
  if (input.type === "image" || mime.startsWith("image/")) {
    return "image";
  }
  return "file";
}

export function attachmentName(input: {
  mimeType?: string;
  name?: string;
  type?: string;
}): string {
  const cleaned = input.name?.trim();
  if (cleaned) {
    return cleaned.slice(0, 120);
  }
  return input.type === "audio" ? "voice message" : `${input.type ?? "file"}`;
}

export function isWithinAttachmentLimit(bytes: number): boolean {
  return bytes > 0 && bytes <= MAX_ATTACHMENT_BYTES;
}

// What the conversation records about a voice message, in the same words the
// agent reads. The audio itself is saved either way.
export type TranscriptOutcome =
  | { status: "done"; text: string }
  | { status: "unavailable" }
  | { status: "failed" };

export function voiceNote(outcome: TranscriptOutcome): string {
  switch (outcome.status) {
    case "done":
      return `[voice message, transcript: ${outcome.text.trim().slice(0, 4000)}]`;
    case "unavailable":
      return "[voice message: transcription is not set up, so the audio was saved but not read]";
    default:
      return "[voice message: transcription failed, so the audio was saved but not read]";
  }
}
