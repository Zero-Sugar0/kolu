import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  fileHandleFor,
  fileNameFromPathname,
  looksLikeFileRef,
  ownedPathnameFromFileRef,
  pathnameFromHandle,
} from "@/lib/files/handles";

describe("file handles", () => {
  it("builds an owner-scoped handle from the blob pathname", () => {
    assert.equal(
      fileHandleFor("agent-files/user-1/abc-report.pdf"),
      "file:agent-files/user-1/abc-report.pdf"
    );
  });

  it("resolves a handle, a stored-file ref, and an app link for the owner", () => {
    const pathname = "agent-files/user-1/abc-report.pdf";
    assert.equal(
      pathnameFromHandle(fileHandleFor(pathname), "user-1"),
      pathname
    );
    assert.equal(
      ownedPathnameFromFileRef(
        "stored-file:/api/files/agent-files/user-1/abc-report.pdf",
        "user-1"
      ),
      pathname
    );
    assert.equal(
      ownedPathnameFromFileRef(
        "/api/files/agent-files/user-1/abc-report.pdf",
        "user-1"
      ),
      pathname
    );
  });

  it("refuses another owner's handle", () => {
    assert.equal(
      pathnameFromHandle("file:agent-files/user-1/abc-report.pdf", "user-2"),
      null
    );
  });

  it("reads the stored file name from the pathname", () => {
    assert.equal(
      fileNameFromPathname(
        "agent-files/user-1/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee-report.pdf"
      ),
      "report.pdf"
    );
  });

  it("recognises handle and legacy file forms", () => {
    assert.equal(looksLikeFileRef("file:agent-files/user-1/a.pdf"), true);
    assert.equal(looksLikeFileRef("hello"), false);
  });
});
