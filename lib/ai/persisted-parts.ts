// What is saved to the database. Screenshots and inlined browser images are large
// base64 payloads; the live chat shows them, but the saved copy keeps only a marker.
// Exported storage state holds cookies and local storage, so the saved copy keeps
// only a marker. File parts are saved as links to the private store. A data URL
// would put the whole file in the row, so it is replaced with a marker instead.
export function toPersistedParts<T extends { type: string }>(parts: T[]): T[] {
  return parts.map((part) => {
    if (part.type === "file" && isDataUrl((part as { url?: unknown }).url)) {
      return {
        text: "[file omitted from the saved chat]",
        type: "text",
      } as unknown as T;
    }
    if (part.type === "tool-chusky_screenshot") {
      const { state, output } = part as unknown as {
        state?: string;
        output?: { mimeType?: unknown };
      };
      if (state !== "output-available" || !output) {
        return part;
      }
      return {
        ...part,
        output: { data: "", mimeType: output.mimeType, omitted: true },
      } as T;
    }
    if (part.type === "tool-chusky_images") {
      const { state, output } = part as unknown as {
        state?: string;
        output?: unknown;
      };
      if (state !== "output-available" || !output) {
        return part;
      }
      return {
        ...part,
        output: omitInlineImageBytes(output),
      } as T;
    }
    if (part.type === "tool-chusky_export_storage_state") {
      const { state, output } = part as unknown as {
        state?: string;
        output?: unknown;
      };
      if (state !== "output-available" || output === undefined) {
        return part;
      }
      return {
        ...part,
        output: { omitted: true },
      } as T;
    }
    return part;
  });
}

function omitInlineImageBytes(output: unknown): unknown {
  if (!output || typeof output !== "object") {
    return output;
  }
  if (Array.isArray(output)) {
    return output.map((item) => omitInlineImageBytes(item));
  }
  const record = output as Record<string, unknown>;
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (
      (key === "data" || key === "bytes" || key === "base64") &&
      typeof value === "string" &&
      value.length > 0
    ) {
      next[key] = "";
      next.omitted = true;
      continue;
    }
    next[key] = omitInlineImageBytes(value);
  }
  return next;
}

function isDataUrl(url: unknown): boolean {
  return typeof url === "string" && url.startsWith("data:");
}
