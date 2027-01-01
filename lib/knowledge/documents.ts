import { KNOWLEDGE_CONTENT_MAX, KNOWLEDGE_TITLE_MAX } from "./rules";

// Files the owner can add to the knowledge base: plain text, Markdown and PDF.
export const UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
export const UPLOAD_MAX_ENTRIES = 40;
const CHUNK_TARGET = 7000;
const EXTRACT_TIMEOUT_MS = 20_000;

export type UploadKind = "txt" | "md" | "pdf";

export class UploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UploadError";
  }
}

export function uploadKindFor(fileName: string): UploadKind | null {
  const dot = fileName.lastIndexOf(".");
  if (dot < 0) {
    return null;
  }
  const extension = fileName.slice(dot + 1).toLowerCase();
  return extension === "txt" || extension === "md" || extension === "pdf"
    ? extension
    : null;
}

// Keeps the text as it is, apart from line endings, trailing spaces and runs of
// blank lines, so headings, lists and tables stay readable.
export function normalizeText(raw: string): string {
  return raw
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function splitLong(paragraph: string, max: number): string[] {
  const pieces: string[] = [];
  let rest = paragraph;
  while (rest.length > max) {
    // Prefer to break at a line, then a space, so no word or line is cut in half.
    let cut = rest.lastIndexOf("\n", max);
    if (cut < max / 2) {
      cut = rest.lastIndexOf(" ", max);
    }
    if (cut < max / 2) {
      cut = max;
    }
    pieces.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) {
    pieces.push(rest);
  }
  return pieces.filter(Boolean);
}

// Splits text at paragraph breaks into pieces that each fit one knowledge entry.
export function chunkText(text: string, max = CHUNK_TARGET): string[] {
  const limit = Math.min(max, KNOWLEDGE_CONTENT_MAX);
  const chunks: string[] = [];
  let current = "";
  for (const paragraph of text.split(/\n\n+/)) {
    for (const piece of splitLong(paragraph.trim(), limit)) {
      if (current && current.length + piece.length + 2 > limit) {
        chunks.push(current);
        current = "";
      }
      current = current ? `${current}\n\n${piece}` : piece;
    }
  }
  if (current) {
    chunks.push(current);
  }
  return chunks;
}

function startsWithPdfMarker(bytes: Uint8Array): boolean {
  const marker = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"
  return marker.every((value, index) => bytes[index] === value);
}

export async function extractDocumentText(
  kind: UploadKind,
  bytes: Uint8Array
): Promise<string> {
  if (kind !== "pdf") {
    return normalizeText(new TextDecoder("utf-8").decode(bytes));
  }
  if (!startsWithPdfMarker(bytes)) {
    throw new UploadError("That file isn't a valid PDF.");
  }
  const { extractText, getDocumentProxy } = await import("unpdf");
  const extraction = (async () => {
    const pdf = await getDocumentProxy(bytes);
    const { text } = await extractText(pdf, { mergePages: true });
    return text;
  })();
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(
      () => reject(new UploadError("That PDF took too long to read.")),
      EXTRACT_TIMEOUT_MS
    )
  );
  return normalizeText(await Promise.race([extraction, timeout]));
}

// Turns one uploaded file into knowledge entries: one per chunk, numbered when
// there is more than one.
export function entriesForDocument(
  fileName: string,
  text: string
): { title: string; content: string }[] {
  if (!text.trim()) {
    throw new UploadError(
      "No readable text found. If this is a scanned PDF, paste the text instead."
    );
  }
  const chunks = chunkText(text);
  if (chunks.length > UPLOAD_MAX_ENTRIES) {
    throw new UploadError(
      "This file is too long to add at once. Split it into smaller files."
    );
  }
  const base = fileName.replace(/\.[^.]+$/, "").slice(0, 120) || "Document";
  return chunks.map((content, index) => ({
    content,
    title:
      chunks.length === 1
        ? base.slice(0, KNOWLEDGE_TITLE_MAX)
        : `${base} (${index + 1} of ${chunks.length})`,
  }));
}
