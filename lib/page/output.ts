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

export function pageIdFromToolOutput(output: unknown): string | undefined {
  const direct = asRecord(output);
  if (typeof direct?.id === "string") {
    return direct.id;
  }
  const wrapped = asRecord(direct?.page);
  return typeof wrapped?.id === "string" ? wrapped.id : undefined;
}
