import type { UIMessageChunk } from "ai";

// Passes UI chunks through and saves the text so far every `every` characters.
// The first text is saved at once, so an interrupted reply is never empty in
// the database. A durable run's output reaches the database through this
// transform, because the workflow itself does not write UI messages.
export function createTextCheckpointTransform(
  save: (text: string) => Promise<unknown>,
  every = 48
) {
  let text = "";
  let lastSavedLength = 0;

  return new TransformStream<UIMessageChunk, UIMessageChunk>({
    async transform(chunk, controller) {
      if (chunk.type === "text-delta") {
        text += chunk.delta;
        if (lastSavedLength === 0 || text.length - lastSavedLength >= every) {
          lastSavedLength = text.length;
          await save(text);
        }
      }
      controller.enqueue(chunk);
    },
  });
}
