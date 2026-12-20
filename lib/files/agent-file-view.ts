// What the chat shows for a file the agent sent. Kept free of UI code so it can be tested.

export type AgentFile = {
  logoUrl?: string;
  mediaType?: string;
  name: string;
  url: string;
};

export function agentFileName(url: string, filename?: string): string {
  if (filename) {
    return filename;
  }
  try {
    const last = new URL(url).pathname.split("/").filter(Boolean).pop();
    return last ? decodeURIComponent(last) : "file";
  } catch {
    return "file";
  }
}

export function isImageFile(file: AgentFile): boolean {
  return file.mediaType?.startsWith("image/") ?? false;
}

// What a file is, for the card in the chat: its family, its type label and the colour of its icon.
export type FileKind = {
  category: string;
  label: string;
  tone: "pdf" | "word" | "sheet" | "text" | "data" | "generic";
};

const KINDS: Record<string, FileKind> = {
  "application/json": { category: "Data", label: "JSON", tone: "data" },
  "application/pdf": { category: "Document", label: "PDF", tone: "pdf" },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {
    category: "Spreadsheet",
    label: "XLSX",
    tone: "sheet",
  },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
    category: "Document",
    label: "DOCX",
    tone: "word",
  },
  "text/csv": { category: "Data", label: "CSV", tone: "data" },
  "text/markdown": { category: "Text", label: "Markdown", tone: "text" },
  "text/plain": { category: "Text", label: "Text", tone: "text" },
};

export function fileKind(mediaType?: string): FileKind {
  return (
    (mediaType && KINDS[mediaType]) || {
      category: "File",
      label: mediaType ?? "File",
      tone: "generic",
    }
  );
}

// The name as a person reads it: the extension removed, dashes and underscores turned into
// spaces, and the first letter capitalised. "sample-review.docx" reads "Sample review".
export function displayName(name: string): string {
  const withoutExtension = name.replace(/\.[a-z0-9]{1,5}$/i, "");
  const spaced = withoutExtension.replace(/[-_]+/g, " ").trim();
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : name;
}

// The logo of a document the agent sent, for its card. Only a copy stored by the app is accepted,
// so a file can never point the card at any other picture.
export function agentFileLogo(providerMetadata: unknown): string | undefined {
  const logo = (providerMetadata as { yed?: { logoUrl?: unknown } } | undefined)
    ?.yed?.logoUrl;
  return typeof logo === "string" && logo.startsWith("/api/files/agent-files/")
    ? logo
    : undefined;
}
