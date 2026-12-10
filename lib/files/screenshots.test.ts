import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ModelMessage } from "ai";
import { withLatestScreenshot } from "@/lib/files/screenshots";

const url = (name: string) => `/api/files/agent-files/user-1/${name}.png`;
const files: Record<string, { data: Buffer }> = {
  "agent-files/user-1/one.png": { data: Buffer.from("ONE") },
  "agent-files/user-1/two.png": { data: Buffer.from("TWO") },
};
const read = async (pathname: string) => files[pathname] ?? null;

function shotResult(id: string, name: string): ModelMessage {
  return {
    content: [
      {
        output: {
          type: "json",
          value: { mimeType: "image/png", screenshotUrl: url(name) },
        },
        toolCallId: id,
        toolName: "computerScreenshot",
        type: "tool-result",
      },
    ],
    role: "tool",
  } as unknown as ModelMessage;
}

type Out = { content: Array<{ output: { type: string; value: unknown } }> };
const outputOf = (message: ModelMessage) =>
  (message as unknown as Out).content[0].output;

describe("withLatestScreenshot", () => {
  it("sends only the newest screenshot as an image", async () => {
    const out = await withLatestScreenshot(
      [shotResult("a", "one"), shotResult("b", "two")],
      "user-1",
      read
    );
    assert.equal(outputOf(out[0]).type, "json");
    assert.equal(outputOf(out[1]).type, "content");
    const value = outputOf(out[1]).value as unknown[];
    assert.deepEqual(value[1], {
      data: Buffer.from("TWO").toString("base64"),
      mediaType: "image/png",
      type: "image-data",
    });
  });

  it("moves the image to the newest screenshot on the next step", async () => {
    const first = await withLatestScreenshot(
      [shotResult("a", "one")],
      "user-1",
      read
    );
    const next = await withLatestScreenshot(
      [...first, shotResult("b", "two")],
      "user-1",
      read
    );
    assert.equal(outputOf(next[0]).type, "json");
    assert.equal(outputOf(next[1]).type, "content");
    assert.equal(
      (outputOf(next[0]).value as Record<string, unknown>).screenshotUrl,
      url("one")
    );
  });

  it("leaves messages alone when there is no screenshot", async () => {
    const messages = [{ content: "hi", role: "user" }] as ModelMessage[];
    assert.equal(
      await withLatestScreenshot(messages, "user-1", read),
      messages
    );
  });
});
