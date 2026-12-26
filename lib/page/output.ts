import type { PageData } from "./schema";

type Wrapped = { notes?: unknown; page?: unknown };

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : null;
}

function asPage(value: unknown): PageData | null {
  const record = asRecord(value);
  if (!record) {
    return null;
  }
  if (typeof record.id !== "string" || typeof record.title !== "string") {
    return null;
  }
  if (!Array.isArray(record.sections)) {
    return null;
  }
  return record as PageData;
}

// showPage used to return the page itself. It later returned { notes, page }.
// Saved chats still hold both shapes, so the UI reads either one.
export function pageFromToolOutput(output: unknown): PageData | null {
  const direct = asPage(output);
  if (direct) {
    const notes = asRecord(output)?.notes;
    return Array.isArray(notes)
      ? { ...direct, notes: notes.filter((note) => typeof note === "string") }
      : direct;
  }
  const wrapped = asRecord(output) as Wrapped | null;
  const page = asPage(wrapped?.page);
  if (!page) {
    return null;
  }
  const notes = Array.isArray(wrapped?.notes)
    ? wrapped.notes.filter((note) => typeof note === "string")
    : page.notes;
  return notes ? { ...page, notes } : page;
}

type PagePartLike = {
  output?: unknown;
  state?: string;
  toolCallId?: string;
  type: string;
};

// A reply can contain a drawn page plus failed retries. Show the fallback only
// when nothing drew, and only for the last failed call.
export function shouldShowPageFallback(
  parts: PagePartLike[],
  toolCallId: string | undefined
): boolean {
  const pageCalls = parts.filter((part) => part.type === "tool-showPage");
  const pageShown = pageCalls.some(
    (part) =>
      part.state === "output-available" &&
      pageFromToolOutput(part.output) !== null
  );
  if (pageShown || !toolCallId) {
    return false;
  }
  const lastFailed = [...pageCalls]
    .reverse()
    .find(
      (part) =>
        part.state === "output-error" ||
        (part.state === "output-available" &&
          pageFromToolOutput(part.output) === null)
    );
  return lastFailed?.toolCallId === toolCallId;
}

export function pageIdFromToolOutput(output: unknown): string | undefined {
  const direct = asRecord(output);
  if (typeof direct?.id === "string") {
    return direct.id;
  }
  const wrapped = asRecord(direct?.page);
  return typeof wrapped?.id === "string" ? wrapped.id : undefined;
}
