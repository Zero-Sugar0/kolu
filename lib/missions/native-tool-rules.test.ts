import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classifyNativeTool } from "@/lib/missions/native-tool-rules";

describe("classifyNativeTool", () => {
  it("runs reads and reversible writes without waiting", () => {
    assert.equal(classifyNativeTool("readMemoryFile"), "research");
    assert.equal(classifyNativeTool("writeMemoryFile"), "draft");
  });

  it("makes deletions wait for the owner", () => {
    assert.equal(classifyNativeTool("deleteMemoryFile"), "delete");
  });

  it("runs the agent's own sandbox and computer without asking", () => {
    assert.equal(classifyNativeTool("sandboxCreate"), "draft");
    assert.equal(classifyNativeTool("sandboxDelete"), "draft");
    assert.equal(classifyNativeTool("computerClick"), "draft");
  });

  it("asks the owner about anything it does not know", () => {
    assert.equal(classifyNativeTool("somethingNew"), "commit_terms");
  });
});
