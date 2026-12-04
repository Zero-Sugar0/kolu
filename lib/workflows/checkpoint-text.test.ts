import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { UIMessageChunk } from "ai";
import { createTextCheckpointTransform } from "./checkpoint-text";

async function run(chunks: UIMessageChunk[], every: number) {
  const saved: string[] = [];
  const transform = createTextCheckpointTransform((text) => {
    saved.push(text);
    return Promise.resolve();
  }, every);
  const source = new ReadableStream<UIMessageChunk>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(chunk);
      }
      controller.close();
    },
  });
  const passed: UIMessageChunk[] = [];
  // Node streams are async-iterable at runtime; the DOM typings do not say so.
  for await (const chunk of source.pipeThrough(
    transform
  ) as unknown as AsyncIterable<UIMessageChunk>) {
    passed.push(chunk);
  }
  return { passed, saved };
}

const delta = (value: string) =>
  ({ delta: value, id: "t", type: "text-delta" }) as UIMessageChunk;

describe("createTextCheckpointTransform", () => {
  it("saves the first delta immediately, then every N characters", async () => {
    const { saved } = await run(
      [delta("ab"), delta("cd"), delta("efgh"), delta("ij")],
      4
    );
    assert.deepEqual(saved, ["ab", "abcdefgh"]);
  });

  it("passes every chunk through unchanged", async () => {
    const chunks = [delta("hi"), { type: "finish" } as UIMessageChunk];
    const { passed } = await run(chunks, 48);
    assert.deepEqual(passed, chunks);
  });

  it("does not hold chunks back while a save is slow", async () => {
    let saveFinished = false;
    const transform = createTextCheckpointTransform(
      () =>
        new Promise((resolve) => {
          setTimeout(() => {
            saveFinished = true;
            resolve(undefined);
          }, 50);
        }),
      48
    );
    const source = new ReadableStream<UIMessageChunk>({
      start(controller) {
        controller.enqueue(delta("hi"));
        controller.enqueue({ type: "finish" } as UIMessageChunk);
        controller.close();
      },
    });
    const reader = source.pipeThrough(transform).getReader();
    const first = await reader.read();
    assert.equal(first.value?.type, "text-delta");
    assert.equal(saveFinished, false);
    await reader.read();
    await reader.read();
  });
});
