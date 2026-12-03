// Screenshots from the browser tools are large base64 images. The live chat
// shows them, but the saved copy keeps only a marker so the database stays small.
export function toPersistedParts<T extends { type: string }>(parts: T[]): T[] {
  return parts.map((part) => {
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
