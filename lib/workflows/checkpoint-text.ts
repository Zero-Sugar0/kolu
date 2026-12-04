import type { UIMessageChunk } from "ai";

// Passes UI chunks through and saves the text so far every `every` characters.
// The first text is saved at once, so an interrupted reply is never empty in
// the database. A durable run's output reaches the database through this
// transform, because the workflow itself does not write UI messages.
//
// Saves run in the background and never hold up a chunk: a slow database
// would otherwise stall the reply and any tool output behind it. Only the
// latest text is saved, and the stream waits for a pending save before it
// closes.
export function createTextCheckpointTransform(
  save: (text: string) => Promise<unknown>,
  every = 48
) {
  let text = "";
  let requestedLength = 0;
  let savedLength = 0;
  let latest = "";
  let saving: Promise<void> | null = null;

  // Saves the latest text until nothing newer is waiting.
  const runSaves = async (): Promise<void> => {
    const snapshot = latest;
    if (savedLength === snapshot.length) {
      saving = null;
      return;
    }
    savedLength = snapshot.length;
    try {
      await save(snapshot);
    } catch (error) {
      console.error("[chat] could not checkpoint reply", error);
    }
    return runSaves();
  };

  const requestSave = (snapshot: string) => {
    latest = snapshot;
    saving ??= runSaves();
  };

  return new TransformStream<UIMessageChunk, UIMessageChunk>({
    async flush() {
      await saving;
    },
    transform(chunk, controller) {
      if (chunk.type === "text-delta") {
        text += chunk.delta;
        if (requestedLength === 0 || text.length - requestedLength >= every) {
          requestedLength = text.length;
          requestSave(text);
        }
      }
      controller.enqueue(chunk);
    },
  });
}
