import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { emailsFromRecallTranscript } from "@/lib/meetings/transcript-emails";

describe("transcript participant emails", () => {
  it("reads emails from a completed transcript", () => {
    const found = emailsFromRecallTranscript([
      {
        participant: { email: "Ama@Example.com", id: 4, name: "Ama" },
        words: [{ text: "Hello" }],
      },
    ]);
    assert.deepEqual(found, [{ email: "ama@example.com", id: 4, name: "Ama" }]);
  });
});
