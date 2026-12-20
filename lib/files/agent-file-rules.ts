// Rules for files the agent creates and sends. Pure, so they can be tested directly.
// The formats are deliberately narrow: text the person can open anywhere, and PDF.
// HTML is left out, because a file served from storage should never run in a browser.

export const MAX_AGENT_FILE_BYTES = 10 * 1024 * 1024;

export const AGENT_FILE_TYPES = {
  "application/json": ".json",
  "application/pdf": ".pdf",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    ".docx",
  "image/gif": ".gif",
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "text/csv": ".csv",
  "text/markdown": ".md",
  "text/plain": ".txt",
} as const;

export type AgentFileMediaType = keyof typeof AGENT_FILE_TYPES;

export const AGENT_FILE_MEDIA_TYPES = Object.keys(AGENT_FILE_TYPES) as [
  AgentFileMediaType,
  ...AgentFileMediaType[],
];

// The extension a file must carry for its type, so downloads open correctly.
export function extensionFor(mediaType: AgentFileMediaType): string {
  return AGENT_FILE_TYPES[mediaType];
}

// Binary formats (PDF and images) travel as base64; the rest are text.
export function isBinaryAgentFile(mediaType: AgentFileMediaType): boolean {
  return (
    mediaType === "application/pdf" ||
    mediaType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    mediaType ===
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
    mediaType.startsWith("image/")
  );
}

// A safe name: letters, digits, dashes and underscores, with the right extension.
export function normalizeAgentFileName(
  rawName: string,
  mediaType: AgentFileMediaType
): string {
  const extension = extensionFor(mediaType);
  const base = rawName
    .trim()
    .toLowerCase()
    .replace(/\.[a-z0-9]{1,6}$/, "")
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  if (!base) {
    throw new Error("Give the file a name using letters or numbers.");
  }
  return `${base}${extension}`;
}

// Decodes the content the agent supplies. Text is stored as UTF-8; PDF must be
// base64, because it is binary.
export function decodeAgentFileContent(input: {
  content: string;
  encoding: "base64" | "text";
  mediaType: AgentFileMediaType;
}): Buffer {
  if (isBinaryAgentFile(input.mediaType) && input.encoding !== "base64") {
    throw new Error("PDF and image files must be sent as base64.");
  }
  const data =
    input.encoding === "base64"
      ? Buffer.from(input.content, "base64")
      : Buffer.from(input.content, "utf8");
  if (data.byteLength === 0) {
    throw new Error("The file is empty.");
  }
  if (data.byteLength > MAX_AGENT_FILE_BYTES) {
    throw new Error("The file is larger than 10 MB.");
  }
  return data;
}
