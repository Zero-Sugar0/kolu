import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resumingBody } from "@/lib/workflows/resumable-stream";

const sse = (chunk: object) => `data: ${JSON.stringify(chunk)}\n\n`;

const streamOf = (text: string) =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(text));
      controller.close();
    },
  });

const waiting = { data: {}, transient: true, type: "data-waiting-status" };
const run = [
  { type: "start" },
  { id: "t", type: "text-start" },
  { delta: "Hi", id: "t", type: "text-delta" },
  { delta: " there", id: "t", type: "text-delta" },
  { id: "t", type: "text-end" },
  { type: "finish" },
];

describe("resumingBody", () => {
  it("resumes after a cut event and sends each chunk once", async () => {
    // The first connection sends the waiting chunk, three run chunks, and
    // half of the fourth. The waiting chunk is not part of the run's count.
    const cut =
      sse(waiting) +
      run.slice(0, 3).map(sse).join("") +
      sse(run[3]).slice(0, 15);

    const startIndexes: number[] = [];
    const resumed = resumingBody(streamOf(cut), (startIndex) => {
      startIndexes.push(startIndex);
      // The reconnect route counts only run chunks, so it skips by that count.
      const rest = run.slice(startIndex).map(sse).join("");
      return Promise.resolve(new Response(streamOf(rest), { status: 200 }));
    });

    const text = await new Response(resumed).text();

    assert.deepEqual(startIndexes, [3]);
    assert.equal(text, sse(waiting) + run.map(sse).join(""));
  });

  it("does not reconnect after a finish chunk", async () => {
    const full = run.map(sse).join("");
    let calls = 0;
    const text = await new Response(
      resumingBody(streamOf(full), () => {
        calls += 1;
        return Promise.resolve(null);
      })
    ).text();

    assert.equal(calls, 0);
    assert.equal(text, full);
  });

  it("stops when the reconnect fails", async () => {
    const cut = sse(run[0]) + sse(run[1]).slice(0, 5);
    const text = await new Response(
      resumingBody(streamOf(cut), async () => null)
    ).text();

    assert.equal(text, sse(run[0]));
  });
});
