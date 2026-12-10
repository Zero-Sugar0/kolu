import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clampLimit,
  escapeLikePattern,
  snippetAround,
  textOf,
} from "@/lib/conversations/text";

describe("escapeLikePattern", () => {
  it("escapes the wildcard characters", () => {
    assert.equal(escapeLikePattern("50% off_now"), "50\\% off\\_now");
  });
});

describe("snippetAround", () => {
  it("shows the match with context and ellipses where the text was cut", () => {
    const text = `${"a".repeat(200)} refund within 30 days ${"b".repeat(200)}`;
    const snippet = snippetAround(text, "refund");
    assert.match(snippet, /refund within 30 days/);
    assert.ok(snippet.startsWith("…"));
    assert.ok(snippet.endsWith("…"));
    assert.ok(snippet.length < 260);
  });

  it("matches without regard to case", () => {
    assert.match(snippetAround("Our REFUND policy", "refund"), /REFUND/);
  });
});

describe("textOf", () => {
  it("joins only the text parts and ignores tool results and files", () => {
    const parts = [
      { text: "Hello", type: "text" },
      { output: { secret: "x" }, type: "tool-result" },
      { type: "file", url: "https://example.com/a.pdf" },
      { text: "there", type: "text" },
    ];
    assert.equal(textOf(parts), "Hello\nthere");
    assert.equal(textOf("not an array"), "");
  });
});

describe("clampLimit", () => {
  it("keeps the limit in range and uses the fallback when none is given", () => {
    assert.equal(clampLimit(undefined, 8, 20), 8);
    assert.equal(clampLimit(500, 8, 20), 20);
    assert.equal(clampLimit(0, 8, 20), 1);
  });
});
