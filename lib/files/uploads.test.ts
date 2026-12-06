import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ownedPathname, uploadUrl } from "@/lib/files/uploads";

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
    const url = uploadUrl("uploads/user-1/abc-photo.png");
    assert.equal(
      ownedPathname(url.split("/api/files/")[1], "user-1"),
      "uploads/user-1/abc-photo.png"
    );
  });
});
