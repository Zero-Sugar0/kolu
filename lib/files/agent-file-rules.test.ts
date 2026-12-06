import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  decodeAgentFileContent,
  MAX_AGENT_FILE_BYTES,
  normalizeAgentFileName,
} from "@/lib/files/agent-file-rules";

describe("normalizeAgentFileName", () => {
  it("adds the extension for the file type and makes the name safe", () => {
    assert.equal(
      normalizeAgentFileName("Q3 Sales Report!", "text/csv"),
      "q3-sales-report.csv"
    );
  });

  it("replaces a wrong extension rather than keeping it", () => {
    assert.equal(
      normalizeAgentFileName("notes.txt", "text/markdown"),
      "notes.md"
    );
  });

  it("rejects a name with nothing usable in it", () => {
    assert.throws(() => normalizeAgentFileName("!!!", "text/plain"));
  });
});

describe("decodeAgentFileContent", () => {
  it("stores text as UTF-8", () => {
    const data = decodeAgentFileContent({
      content: "hello",
      encoding: "text",
      mediaType: "text/plain",
    });
    assert.equal(data.toString("utf8"), "hello");
  });

  it("requires PDF content to be base64", () => {
    assert.throws(() =>
      decodeAgentFileContent({
        content: "%PDF",
        encoding: "text",
        mediaType: "application/pdf",
      })
    );
  });

  it("rejects an empty file and one over the limit", () => {
    assert.throws(() =>
      decodeAgentFileContent({
        content: "",
        encoding: "text",
        mediaType: "text/plain",
      })
    );
    const big = "a".repeat(MAX_AGENT_FILE_BYTES + 1);
    assert.throws(() =>
      decodeAgentFileContent({
        content: big,
        encoding: "text",
        mediaType: "text/plain",
      })
    );
  });
});
