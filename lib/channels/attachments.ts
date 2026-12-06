import "server-only";

import { randomUUID } from "node:crypto";
import { put } from "@vercel/blob";
import { gateway, transcribe } from "ai";
import type { Attachment } from "chat";
import convertHeic from "heic-convert";
import {
  attachmentKind,
  attachmentName,
  isHeicLike,
  isModelImageType,
  isWithinAttachmentLimit,
  type TranscriptOutcome,
} from "@/lib/channels/attachment-rules";
import { ownedFileUrl, ownedFolder } from "@/lib/files/uploads";

// Files sent through a channel are stored like files uploaded on the web: in
// Vercel Blob, referenced from the message's parts. Voice notes are transcribed
// through the AI Gateway. CHANNEL_TRANSCRIPTION_MODEL overrides the model; set it
// to "off" to keep voice notes unread.
const DEFAULT_TRANSCRIPTION_MODEL = "microsoft/mai-transcribe-2.5";

export type StoredAttachment = {
  kind: "image" | "audio" | "file";
  mediaType: string;
  name: string;
  // False for an image no model can read (for example HEIC that failed to convert).
  // The agent is told, rather than sent a file it cannot use.
  readable: boolean;
  transcript: TranscriptOutcome | null;
  url: string;
};

// HEIC is the iPhone default. Convert it to JPEG so the file can be shown in the
// chat and read by a vision model. Returns null when the file cannot be converted.
async function toModelFormat(
  data: Buffer,
  input: { mediaType: string; name: string }
): Promise<{ data: Buffer; mediaType: string; name: string } | null> {
  if (!isHeicLike(input)) {
    return { data, mediaType: input.mediaType, name: input.name };
  }
  try {
    const converted = await convertHeic({
      buffer: data,
      format: "JPEG",
      quality: 0.9,
    });
    return {
      data: Buffer.from(converted),
      mediaType: "image/jpeg",
      name: `${input.name.replace(/\.(heic|heif)$/i, "")}.jpg`,
    };
  } catch (error) {
    console.error("[channels] HEIC conversion failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return null;
  }
}

async function downloadAttachment(file: Attachment): Promise<Buffer | null> {
  try {
    const data = file.fetchData ? await file.fetchData() : file.data;
    if (!data) {
      return null;
    }
    return Buffer.isBuffer(data) ? data : Buffer.from(data as ArrayBuffer);
  } catch (error) {
    console.error("[channels] attachment download failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return null;
  }
}

async function transcribeVoice(data: Buffer): Promise<TranscriptOutcome> {
  const modelId =
    process.env.CHANNEL_TRANSCRIPTION_MODEL?.trim() ||
    DEFAULT_TRANSCRIPTION_MODEL;
  if (modelId === "off") {
    return { status: "unavailable" };
  }
  try {
    const result = await transcribe({
      audio: new Uint8Array(data),
      model: gateway.transcriptionModel(modelId),
    });
    const text = result.text?.trim() ?? "";
    return text ? { status: "done", text } : { status: "failed" };
  } catch (error) {
    console.error("[channels] transcription failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return { status: "failed" };
  }
}

// Returns null when the file cannot be saved (too large, or the download failed).
// The caller records that, so the conversation stays honest about what arrived.
export async function storeInboundAttachment(
  file: Attachment,
  userId: string
): Promise<StoredAttachment | null> {
  const data = await downloadAttachment(file);
  if (!(data && isWithinAttachmentLimit(data.byteLength))) {
    return null;
  }

  const kind = attachmentKind({ mimeType: file.mimeType, type: file.type });
  const name = attachmentName({
    mimeType: file.mimeType,
    name: file.name,
    type: file.type,
  });
  const original = {
    mediaType: file.mimeType ?? "application/octet-stream",
    name,
  };
  const prepared = await toModelFormat(data, original);
  const stored = prepared ?? { ...original, data };
  const { mediaType } = stored;
  const safeName = stored.name.replace(/[^a-zA-Z0-9._-]/g, "_");

  try {
    const pathname = `${ownedFolder("channels", userId)}${randomUUID()}-${safeName}`;
    await put(pathname, new Blob([stored.data], { type: mediaType }), {
      access: "private",
      contentType: mediaType,
    });
    const transcript = kind === "audio" ? await transcribeVoice(data) : null;
    const readable =
      kind !== "image" || (prepared !== null && isModelImageType(mediaType));
    return {
      kind,
      mediaType,
      name: stored.name,
      readable,
      transcript,
      url: ownedFileUrl(pathname),
    };
  } catch (error) {
    console.error("[channels] attachment store failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return null;
  }
}
