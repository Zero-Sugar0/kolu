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
    assert.equal(classifyNativeTool("sandboxDelete"), "delete");
  });

  it("makes running code or driving a machine wait for the owner", () => {
    assert.equal(classifyNativeTool("sandboxCreate"), "run_code");
    assert.equal(classifyNativeTool("computerClick"), "run_code");
  });

  it("asks the owner about anything it does not know", () => {
    assert.equal(classifyNativeTool("somethingNew"), "commit_terms");
  });
});
