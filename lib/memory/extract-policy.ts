// Automatic extraction may insert a new fact or refresh a row it wrote
// earlier. Owner- and agent-written rows stay as they are.
export function canReplaceWithExtractedFact(
  existing: { autoSaved: boolean } | null
): boolean {
  if (!existing) {
    return true;
  }
  return existing.autoSaved;
}

// The chat cursor must stop at the last message that was actually read.
// Using the chat's latest timestamp would skip any messages past the page.
export function chatExtractCursor(input: {
  lastProcessedAt: Date | null;
  latestAt: Date;
  pageWasFull: boolean;
}): Date {
  if (input.pageWasFull && input.lastProcessedAt) {
    return input.lastProcessedAt;
  }
  return input.lastProcessedAt ?? input.latestAt;
}
