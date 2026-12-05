import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { transcriptTextFromWords } from "@/lib/meetings/transcript";

describe("transcriptTextFromWords", () => {
  it("joins words with spaces", () => {
    assert.equal(
      transcriptTextFromWords([
        { text: "I'll" },
        { text: "listen" },
        { text: "and" },
        { text: "speak" },
      ]),
      "I'll listen and speak"
    );
  });

  it("attaches punctuation to the word before it", () => {
    assert.equal(
      transcriptTextFromWords([
        { text: "Hello" },
        { text: "," },
        { text: "Ama" },
        { text: "?" },
      ]),
      "Hello, Ama?"
    );
  });

  it("ignores empty tokens and trims", () => {
    assert.equal(
      transcriptTextFromWords([{ text: " " }, { text: "Okay" }, { text: "" }]),
      "Okay"
    );
  });

  it("returns an empty string for no words", () => {
    assert.equal(transcriptTextFromWords([]), "");
  });
});
