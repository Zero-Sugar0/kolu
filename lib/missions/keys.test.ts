import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { candidateKeys } from "@/lib/missions/keys";

describe("candidateKeys", () => {
  it("finds plain identifiers anywhere in the event data", () => {
    const keys = candidateKeys({
      message: { threadId: "18f2a9c4d1b", to: "buyer@example.com" },
      order: { number: "ORD-88412" },
    });
    assert.ok(keys.includes("18f2a9c4d1b"));
    assert.ok(keys.includes("buyer@example.com"));
    assert.ok(keys.includes("ORD-88412"));
  });

  it("ignores very short values and long bodies of text", () => {
    const keys = candidateKeys({ a: "x", body: "y".repeat(300) });
    assert.deepEqual(keys, []);
  });

  it("returns each value once", () => {
    const keys = candidateKeys(["ORD-1", "ORD-1", { again: "ORD-1" }]);
    assert.deepEqual(keys, ["ORD-1"]);
  });

  it("copes with empty input", () => {
    assert.deepEqual(candidateKeys(undefined), []);
    assert.deepEqual(candidateKeys(null), []);
  });
});
