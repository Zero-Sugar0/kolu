// Stored-result paging and field projection for forgeCallResult. Treg's HTTP
// archive pages by offset/limit characters; MCP also accepts max_chars, fields
// and max_items. Apply the same projection locally when the archive returns a
// whole answer.

export type ResultPageOptions = {
  fields?: string[];
  maxChars?: number;
  maxItems?: number;
  offset?: number;
};

const DEFAULT_MAX_CHARS = 24_000;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function clipArrays(value: unknown, maxItems: number): unknown {
  if (Array.isArray(value)) {
    return value.slice(0, maxItems).map((item) => clipArrays(item, maxItems));
  }
  const record = asRecord(value);
  if (!record) {
    return value;
  }
  const copy: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(record)) {
    copy[key] = clipArrays(item, maxItems);
  }
  return copy;
}

function readPath(value: unknown, path: string): unknown {
  const parts = path
    .replaceAll("[]", ".[]")
    .split(".")
    .map((part) => part.trim())
    .filter(Boolean);
  return readParts(value, parts);
}

function readParts(value: unknown, parts: string[]): unknown {
  if (parts.length === 0) {
    return value;
  }
  const [head, ...rest] = parts;
  if (head === "[]") {
    if (!Array.isArray(value)) {
      return;
    }
    return value.map((item) => readParts(item, rest));
  }
  const record = asRecord(value);
  if (!record || head === undefined) {
    return;
  }
  return readParts(record[head], rest);
}

function writePath(
  target: Record<string, unknown>,
  path: string,
  value: unknown
): void {
  const parts = path
    .replaceAll("[]", "")
    .split(".")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) {
    return;
  }
  let cursor: Record<string, unknown> = target;
  for (const [index, part] of parts.entries()) {
    if (index === parts.length - 1) {
      cursor[part] = value;
      return;
    }
    const next = asRecord(cursor[part]) ?? {};
    cursor[part] = next;
    cursor = next;
  }
}

export function projectFields(body: unknown, fields: string[]): unknown {
  if (fields.length === 0) {
    return body;
  }
  const projected: Record<string, unknown> = {};
  for (const field of fields) {
    writePath(projected, field, readPath(body, field));
  }
  return projected;
}

function pageText(text: string, offset: number, maxChars: number) {
  const start = Math.max(0, offset);
  const slice = text.slice(start, start + maxChars);
  const next = start + slice.length;
  return {
    body_text: slice,
    next_offset: next < text.length ? next : null,
    offset: start,
    total_chars: text.length,
  };
}

export function pageStoredResult(
  body: unknown,
  options: ResultPageOptions = {}
): unknown {
  const { maxItems, fields = [] } = options;
  let value = body;
  const record = asRecord(body);
  if (record && "response" in record) {
    value = record.response;
  }
  if (typeof maxItems === "number" && maxItems > 0) {
    value = clipArrays(value, maxItems);
  }
  if (fields.length > 0) {
    value = projectFields(value, fields);
  }
  const text = typeof value === "string" ? value : JSON.stringify(value);
  const offset = options.offset ?? 0;
  const maxChars = options.maxChars ?? DEFAULT_MAX_CHARS;
  if (text !== undefined && (offset > 0 || text.length > maxChars)) {
    const page = pageText(text, offset, maxChars);
    return {
      ...(record && "stored" in record ? { stored: record.stored } : {}),
      page: {
        next_offset: page.next_offset,
        note:
          page.next_offset === null
            ? "This is the last page."
            : `Repeat the same arguments with offset ${page.next_offset} to continue.`,
        offset: page.offset,
        total_chars: page.total_chars,
      },
      preview: page.body_text,
    };
  }
  if (record && "response" in record && value !== record.response) {
    return { ...record, response: value };
  }
  return value;
}

export function downloadsOf(body: unknown): unknown {
  const record = asRecord(body);
  if (!record) {
    return;
  }
  if (Array.isArray(record.downloads)) {
    return record.downloads;
  }
  const output = asRecord(record.output);
  if (output && Array.isArray(output.downloads)) {
    return output.downloads;
  }
}
