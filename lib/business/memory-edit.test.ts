import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applyMemoryFileEdit } from "@/lib/business/memory-edit";

describe("applyMemoryFileEdit", () => {
  it("replaces one unique passage", () => {
    assert.equal(
      applyMemoryFileEdit({
        content: "Tone: friendly.\nSign-off: Ada",
        newString: "Tone: direct.",
        oldString: "Tone: friendly.",
      }),
      "Tone: direct.\nSign-off: Ada"
    );
  });

  it("fails when the passage is missing", () => {
    assert.throws(
      () =>
        applyMemoryFileEdit({
          content: "Tone: friendly.",
          newString: "Tone: direct.",
          oldString: "Tone: formal.",
        }),
      /not found/
    );
  });

  it("fails when the passage matches more than once without replace_all", () => {
    assert.throws(
      () =>
        applyMemoryFileEdit({
          content: "open open",
          newString: "closed",
          oldString: "open",
        }),
      /more than once/
    );
  });

  it("replaces every match when replace_all is set", () => {
    assert.equal(
      applyMemoryFileEdit({
        content: "open open",
        newString: "closed",
        oldString: "open",
        replaceAll: true,
      }),
      "closed closed"
    );
  });
});
