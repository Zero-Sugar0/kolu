import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildFollowupPrompt,
  chunkTranscript,
  mergeTranscriptNotes,
} from "@/lib/followups/extract-input";

describe("buildFollowupPrompt", () => {
  it("includes purpose, brief, chat, messages and existing tasks", () => {
    const prompt = buildFollowupPrompt({
      actions: ["create_task (ok): saved"],
      agentBrief: "Name: Ada",
      callBrief: "Purpose: Confirm the booking",
      chat: ["Pat: please send the deck"],
      existingTasks: ["Send the deck"],
      messages: ["Call outcome: booked Thursday"],
      participants: ["Pat"],
      privateInstructions: "Do not mention the discount.",
      purpose: "Renewal",
      source: { id: "abc", kind: "meeting" },
      transcript: "Pat: we agree.",
    });
    assert.match(prompt, /Purpose:\nRenewal/);
    assert.match(prompt, /Private owner instructions/);
    assert.match(prompt, /Do not mention the discount/);
    assert.match(prompt, /Assigned agent brief/);
    assert.match(prompt, /Call brief/);
    assert.match(prompt, /Meeting chat/);
    assert.match(prompt, /Call messages and logged outcomes/);
    assert.match(prompt, /Tasks already created/);
    assert.match(prompt, /Send the deck/);
    assert.match(prompt, /Pat: we agree/);
  });
});

describe("chunkTranscript", () => {
  it("keeps a short transcript whole", () => {
    assert.deepEqual(chunkTranscript("hello"), { earlier: [], tail: "hello" });
  });

  it("splits a long transcript instead of dropping the start", () => {
    const text = `${"a".repeat(20_000)}${"b".repeat(20_000)}`;
    const chunks = chunkTranscript(text);
    assert.ok(chunks.earlier.length > 0);
    assert.equal(chunks.tail.length, 30_000);
    const merged = mergeTranscriptNotes({
      earlierNotes: ["Earlier decisions"],
      tail: chunks.tail,
    });
    assert.match(merged, /Earlier decisions/);
    assert.match(merged, /Later in the conversation/);
  });
});
