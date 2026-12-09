import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  chatChunk,
  systemPromptOf,
  toModelMessages,
} from "@/lib/meetings/think-stream";

describe("chatChunk", () => {
  it("frames text as an OpenAI-style server-sent event", () => {
    const frame = chatChunk("id-1", "model-a", "Hello", null);
    assert.ok(frame.startsWith("data: "));
    assert.ok(frame.endsWith("\n\n"));
    const body = JSON.parse(frame.slice(6));
    assert.equal(body.object, "chat.completion.chunk");
    assert.equal(body.choices[0].delta.content, "Hello");
    assert.equal(body.choices[0].finish_reason, null);
  });

  it("marks the end of the reply", () => {
    const body = JSON.parse(chatChunk("id-1", "m", null, "stop").slice(6));
    assert.deepEqual(body.choices[0].delta, {});
    assert.equal(body.choices[0].finish_reason, "stop");
  });
});

describe("toModelMessages", () => {
  it("keeps user and assistant turns and joins text parts", () => {
    const out = toModelMessages([
      { content: "Be brief.", role: "system" },
      { content: "What is overdue?", role: "user" },
      {
        content: [
          { text: "Two tasks", type: "text" },
          { text: " are late.", type: "text" },
        ],
        role: "assistant",
      },
      { content: "", role: "user" },
      { content: "ignored", role: "tool" },
    ]);
    assert.deepEqual(out, [
      { content: "What is overdue?", role: "user" },
      { content: "Two tasks are late.", role: "assistant" },
    ]);
  });

  it("never passes system text inside the messages", () => {
    const out = toModelMessages([
      { content: "Be brief.", role: "system" },
      { content: "Hi", role: "user" },
    ]);
    assert.ok(out.every((message) => message.role !== "system"));
  });

  it("collects system text for the system option", () => {
    assert.equal(
      systemPromptOf([
        { content: "Be brief.", role: "system" },
        { content: "Hi", role: "user" },
        { content: "Use plain words.", role: "system" },
      ]),
      "Be brief.\n\nUse plain words."
    );
  });

  it("returns nothing for a body without messages", () => {
    assert.deepEqual(toModelMessages(undefined), []);
    assert.deepEqual(toModelMessages("nope"), []);
  });
});
