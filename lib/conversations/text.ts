// Helpers for searching conversation text. Pure, so they are tested.

// Escapes the characters that LIKE treats as wildcards, so a search for "50%" finds "50%".
export function escapeLikePattern(query: string): string {
  return query.replace(/[\\%_]/g, (char) => `\\${char}`);
}

// A short window of text around the first match, with ellipses where it was cut.
export function snippetAround(
  text: string,
  query: string,
  width = 160
): string {
  const flat = text.replace(/\s+/g, " ").trim();
  const at = flat.toLowerCase().indexOf(query.toLowerCase());
  if (at < 0) {
    return flat.slice(0, width);
  }
  const start = Math.max(0, at - Math.floor(width / 3));
  const end = Math.min(
    flat.length,
    at + query.length + Math.floor((width * 2) / 3)
  );
  return `${start > 0 ? "…" : ""}${flat.slice(start, end)}${end < flat.length ? "…" : ""}`;
}

// The text of a stored message: its text parts, joined. Tool results and files are not text.
export function textOf(parts: unknown): string {
  if (!Array.isArray(parts)) {
    return "";
  }
  return parts
    .flatMap((part) =>
      part &&
      typeof part === "object" &&
      (part as { type?: unknown }).type === "text" &&
      typeof (part as { text?: unknown }).text === "string"
        ? [(part as { text: string }).text]
        : []
    )
    .join("\n")
    .trim();
}

export const MAX_SEARCH_RESULTS = 8;
export const MAX_READ_MESSAGES = 40;
export const MAX_MESSAGE_CHARS = 1000;

export function clampLimit(
  value: number | undefined,
  fallback: number,
  max: number
): number {
  if (value === undefined || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(Math.max(Math.floor(value), 1), max);
}
