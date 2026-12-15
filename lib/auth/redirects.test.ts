import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { safeNextPath } from "./redirects";

describe("safeNextPath", () => {
  it("keeps a path on this site", () => {
    assert.equal(safeNextPath("/invite/abc"), "/invite/abc");
    assert.equal(safeNextPath("/chat?x=1"), "/chat?x=1");
  });

  it("refuses other sites and odd forms", () => {
    for (const value of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "chat",
      "/ok\nLocation: x",
      "",
    ]) {
      assert.equal(safeNextPath(value), null, value);
    }
  });

  it("refuses non-string input", () => {
    assert.equal(safeNextPath(null), null);
    assert.equal(safeNextPath(undefined), null);
    assert.equal(safeNextPath(["/chat"]), null);
  });
});
