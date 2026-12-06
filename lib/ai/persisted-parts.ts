// What is saved to the database. Screenshots from the browser tools are large
// base64 images; the live chat shows them, but the saved copy keeps only a marker.
// File parts are saved as links to the private store. A data URL would put the
// whole file in the row, so it is replaced with a marker instead.
export function toPersistedParts<T extends { type: string }>(parts: T[]): T[] {
  return parts.map((part) => {
    if (part.type === "file" && isDataUrl((part as { url?: unknown }).url)) {
      return {
        text: "[file omitted from the saved chat]",
        type: "text",
      } as unknown as T;
    }
    if (part.type !== "tool-chusky_screenshot") {
      return part;
    }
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
  });
}

function isDataUrl(url: unknown): boolean {
  return typeof url === "string" && url.startsWith("data:");
}
