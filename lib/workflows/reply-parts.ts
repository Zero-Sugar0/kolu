// A saved assistant reply needs text, a tool, a file, or a non-status data
// part. A message that only carries data-streamStatus is a blank bubble.

export function hasPersistableAssistantParts(
  parts: readonly { type?: string; text?: string }[]
): boolean {
  return parts.some((part) => {
    const type = part.type ?? "";
    if (type === "text") {
      return (part.text ?? "").trim().length > 0;
    }
    if (
      type.startsWith("tool-") ||
      type === "file" ||
      type === "dynamic-tool"
    ) {
      return true;
    }
    return type.startsWith("data-") && type !== "data-streamStatus";
  });
}
