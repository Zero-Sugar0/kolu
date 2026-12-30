import { type PageData, type PageSection, pageSectionSchema } from "./schema";

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : null;
}

function asText(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim() !== "") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
}

function notesFrom(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) {
    return;
  }
  const notes = value.filter((note) => typeof note === "string");
  return notes.length > 0 ? notes : undefined;
}

function sanitizeSection(value: unknown): PageSection | null {
  const parsed = pageSectionSchema.safeParse(value);
  if (parsed.success) {
    return parsed.data;
  }
  const record = asRecord(value);
  if (!record) {
    return null;
  }
  // Saved chats can hold a text section whose body arrived as another field.
  if (record.kind === "text" || record.kind === undefined) {
    const body =
      asText(record.body) ?? asText(record.text) ?? asText(record.content);
    if (!body) {
      return null;
    }
    const heading = asText(record.heading) ?? asText(record.title);
    const coerced = pageSectionSchema.safeParse({
      body: body.slice(0, 3000),
      heading: heading?.slice(0, 160),
      kind: "text",
    });
    return coerced.success ? coerced.data : null;
  }
  return null;
}

function sanitizePage(value: unknown): PageData | null {
  const record = asRecord(value);
  if (!record) {
    return null;
  }
  const title = asText(record.title)?.trim().slice(0, 120);
  if (!title) {
    return null;
  }
  const rawSections = Array.isArray(record.sections) ? record.sections : [];
  const sections: PageSection[] = [];
  const notes = notesFrom(record.notes) ?? [];
  rawSections.forEach((section, index) => {
    const clean = sanitizeSection(section);
    if (clean) {
      sections.push(clean);
      return;
    }
    notes.push(`Section ${index + 1} could not be shown.`);
  });
  const intro = asText(record.intro)?.slice(0, 800);
  const id =
    typeof record.id === "string" && record.id.trim() !== ""
      ? record.id
      : "page";
  return {
    id,
    intro,
    notes: notes.length > 0 ? notes : undefined,
    sections,
    title,
  };
}

// showPage used to return the page itself. It later returned { notes, page }.
// Saved chats still hold both shapes, so the UI reads either one. Bad sections
// are dropped so a single broken block cannot take the chat down.
export function pageFromToolOutput(output: unknown): PageData | null {
  const record = asRecord(output);
  if (record && asRecord(record.page)) {
    const page = sanitizePage(record.page);
    if (!page) {
      return null;
    }
    const notes = notesFrom(record.notes) ?? page.notes;
    return notes ? { ...page, notes } : page;
  }
  return sanitizePage(output);
}

export function pageFallbackText(page: PageData): string {
  const lines = [
    page.intro,
    ...(page.notes ?? []),
    ...page.sections.flatMap((section) => {
      if (section.kind === "text") {
        return [section.heading, section.body].filter(Boolean);
      }
      if (section.kind === "callout") {
        return [section.title, section.text];
      }
      if ("title" in section && typeof section.title === "string") {
        return [section.title];
      }
      return [];
    }),
  ].filter(
    (line): line is string => typeof line === "string" && line.trim() !== ""
  );
  return lines.join("\n\n");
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
