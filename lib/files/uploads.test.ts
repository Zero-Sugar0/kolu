import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ownedFileUrl,
  ownedPathname,
  withinInlineBudget,
} from "@/lib/files/uploads";

describe("upload paths", () => {
  it("opens only the owner's own folder", () => {
    assert.equal(
      ownedPathname("uploads/user-1/abc-photo.png", "user-1"),
      "uploads/user-1/abc-photo.png"
    );
    assert.equal(ownedPathname("uploads/user-2/abc-photo.png", "user-1"), null);
  });

  it("refuses traversal and empty segments", () => {
    assert.equal(
      ownedPathname("uploads/user-1/../user-2/x.png", "user-1"),
      null
    );
    assert.equal(ownedPathname("uploads/user-1//x.png", "user-1"), null);
  });

  it("round-trips the URL the chat keeps", () => {
    const url = ownedFileUrl("uploads/user-1/abc-photo.png");
    assert.equal(
      ownedPathname(url.split("/api/files/")[1], "user-1"),
      "uploads/user-1/abc-photo.png"
    );
  });
});

describe("ownedPathname across folders", () => {
  it("accepts the owner's agent and channel files", () => {
    assert.equal(
      ownedPathname("agent-files/user-1/x-report.pdf", "user-1"),
      "agent-files/user-1/x-report.pdf"
    );
    assert.equal(
      ownedPathname("channels/user-1/x-photo.jpg", "user-1"),
      "channels/user-1/x-photo.jpg"
    );
  });

  it("refuses another owner's folder in any store", () => {
    assert.equal(ownedPathname("agent-files/user-2/x.pdf", "user-1"), null);
    assert.equal(ownedPathname("channels/user-2/x.jpg", "user-1"), null);
    assert.equal(ownedPathname("other/user-1/x.jpg", "user-1"), null);
  });

  it("refuses malformed encoding", () => {
    assert.equal(ownedPathname("uploads/user-1/%E0%A4%A", "user-1"), null);
  });
});

describe("withinInlineBudget", () => {
  it("includes files newest first until the byte budget is spent", () => {
    assert.deepEqual(withinInlineBudget([5, 5, 5], 10, 12), [
      true,
      true,
      false,
    ]);
  });

  it("caps the number of files", () => {
    assert.deepEqual(withinInlineBudget([1, 1, 1], 2, 100), [
      true,
      true,
      false,
    ]);
  });
});
