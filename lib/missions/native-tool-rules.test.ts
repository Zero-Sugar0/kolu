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

  it("classifies calls and meetings by what they do on the outside", () => {
    assert.equal(classifyNativeTool("callPlace"), "send_outreach");
    assert.equal(classifyNativeTool("callGet"), "research");
    assert.equal(classifyNativeTool("meetingJoin"), "book_meeting");
    assert.equal(classifyNativeTool("meetingSendChat"), "send_outreach");
  });

  it("keeps the name-based rules for tools it has not listed", () => {
    assert.equal(classifyNativeTool("forgeRequest"), "commit_terms");
    assert.equal(classifyNativeTool("forgeBalance"), "research");
    assert.equal(classifyNativeTool("reachDiscover"), "research");
    assert.equal(classifyNativeTool("reachRun"), "commit_terms");
  });
});

describe("invoice tools", () => {
  it("runs reads and drafts, and makes voiding wait for the owner", () => {
    assert.equal(classifyNativeTool("invoiceList"), "research");
    assert.equal(classifyNativeTool("invoiceCreate"), "draft");
    assert.equal(classifyNativeTool("invoiceRecordPayment"), "draft");
    assert.equal(classifyNativeTool("invoiceVoid"), "delete");
  });
});
