import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { detailKind } from "@/lib/audit/detail";

describe("detailKind", () => {
  it("formats JSON with indentation", () => {
    const result = detailKind('{"ok":true,"count":2}');
    assert.equal(result.kind, "json");
    assert.equal(result.text, '{\n  "ok": true,\n  "count": 2\n}');
  });

  it("treats broken JSON as text, not an error", () => {
    assert.equal(detailKind("{not json").kind, "text");
  });

  it("recognises Markdown by its markers", () => {
    assert.equal(detailKind("## Result\n\nDone.").kind, "markdown");
    assert.equal(
      detailKind("Sent the **invoice** to the client").kind,
      "markdown"
    );
    assert.equal(detailKind("- first\n- second").kind, "markdown");
    assert.equal(detailKind("| a | b |\n| - | - |").kind, "markdown");
  });

  it("leaves ordinary sentences as plain text", () => {
    assert.equal(detailKind("Approved by the owner.").kind, "text");
  });
});
