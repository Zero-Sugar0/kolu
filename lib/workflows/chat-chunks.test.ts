import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createModelCallToUIChunkTransform } from "@ai-sdk/workflow";
import type { UIMessageChunk } from "ai";
import {
  createChatChunkTransform,
  type RunStreamPart,
} from "@/lib/workflows/chat-chunks";

async function run(
  transform: TransformStream<RunStreamPart, UIMessageChunk>,
  input: RunStreamPart[]
) {
  const out: UIMessageChunk[] = [];
  const source = new ReadableStream<RunStreamPart>({
    start(controller) {
      for (const part of input) {
        controller.enqueue(part);
      }
      controller.close();
    },
  });
  const chunks = source.pipeThrough(
    transform
  ) as unknown as AsyncIterable<UIMessageChunk>;
  for await (const chunk of chunks) {
    out.push(chunk);
  }
  return out;
}

// Parts the way WorkflowAgent writes them, with attempts and a reset.
const modelParts = [
  { attemptId: "a1", type: "reset-step" },
  { attemptId: "a1", id: "t", type: "text-start" },
  { attemptId: "a1", id: "t", text: "old", type: "text-delta" },
  { attemptId: "a2", type: "reset-step" },
  { attemptId: "a2", id: "t", type: "text-start" },
  { attemptId: "a2", id: "t", text: "new", type: "text-delta" },
  { attemptId: "a2", id: "t", type: "text-end" },
  { commitAttemptId: "a2", type: "raw" },
] as unknown as RunStreamPart[];

describe("createChatChunkTransform", () => {
  it("matches the SDK converter for model parts alone", async () => {
    const ours = await run(createChatChunkTransform(), modelParts);
    const sdk = await run(
      createModelCallToUIChunkTransform() as TransformStream<
        RunStreamPart,
        UIMessageChunk
      >,
      modelParts
    );
    assert.deepEqual(ours, sdk);
  });

  it("passes tool data chunks through in order", async () => {
    const parts = [
      { id: "t", type: "text-start" },
      { id: "t", text: "Hi", type: "text-delta" },
      { data: "document", id: "d1", type: "data-kind" },
      { data: "Hello", id: "d1", type: "data-textDelta" },
      { id: "t", type: "text-end" },
      { data: null, transient: true, type: "data-finish" },
    ] as unknown as RunStreamPart[];

    const out = (await run(createChatChunkTransform(), parts)).map(
      (chunk) => chunk.type
    );

    assert.deepEqual(out, [
      "start",
      "start-step",
      "text-start",
      "text-delta",
      "data-kind",
      "data-textDelta",
      "text-end",
      "data-finish",
      "finish-step",
      "finish",
    ]);
  });

  it("counts data chunks toward the resume index", async () => {
    const parts = [
      { id: "t", type: "text-start" },
      { data: "document", id: "d1", type: "data-kind" },
      { id: "t", text: "Hi", type: "text-delta" },
    ] as unknown as RunStreamPart[];

    // start, start-step, text-start, data-kind, text-delta. Skipping the first
    // four, the data chunk included, leaves the text delta and the end chunks.
    const out = (
      await run(createChatChunkTransform({ uiStartIndex: 4 }), parts)
    ).map((chunk) => chunk.type);

    assert.deepEqual(out, ["text-delta", "finish-step", "finish"]);
  });

  it("passes a tool's preliminary output through", async () => {
    const parts = [
      { id: "t", type: "text-start" },
      {
        output: { parts: [] },
        preliminary: true,
        toolCallId: "c1",
        type: "tool-output-available",
      },
    ] as unknown as RunStreamPart[];

    const out = (await run(createChatChunkTransform(), parts)).map(
      (chunk) => chunk.type
    );

    assert.ok(out.includes("tool-output-available"));
  });

  it("drops a repeated write id", async () => {
    const parts = [
      { data: "x", id: "d1", type: "data-kind", writeId: "w1" },
      { data: "x", id: "d1", type: "data-kind", writeId: "w1" },
    ] as unknown as RunStreamPart[];

    const out = (await run(createChatChunkTransform(), parts)).map(
      (chunk) => chunk.type
    );

    assert.equal(out.filter((type) => type === "data-kind").length, 1);
  });

  it("rejects a negative resume index", () => {
    assert.throws(() => createChatChunkTransform({ uiStartIndex: -1 }));
  });
});

describe("file chunks a tool writes", () => {
  it("forwards them as they are instead of failing in the model converter", async () => {
    const fileChunk = {
      mediaType: "application/pdf",
      type: "file",
      url: "https://example.test/about-yed.pdf",
    };
    const out = await run(createChatChunkTransform(), [
      fileChunk as unknown as RunStreamPart,
    ]);
    assert.ok(
      out.some(
        (chunk) =>
          chunk.type === "file" &&
          (chunk as { url?: string }).url === fileChunk.url
      ),
      "the file chunk should reach the browser"
    );
  });
});
