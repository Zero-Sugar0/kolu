import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { chunkMemoryText } from "@/lib/memory/chunk";
import { hybridScore, keywordScore, rankHybrid } from "@/lib/memory/hybrid";
import {
  isSafeMemoryFact,
  looksLikeSecret,
  normalizeMemoryKey,
} from "@/lib/memory/secrets";

describe("hybrid memory ranking", () => {
  it("prefers a hit that matches both keyword and vector", () => {
    const ranked = rankHybrid(
      [
        { item: "keyword-only", keyword: 1, vector: 0 },
        { item: "both", keyword: 0.8, vector: 0.9 },
        { item: "vector-only", keyword: 0, vector: 0.7 },
      ],
      2
    );
    assert.deepEqual(ranked, ["both", "keyword-only"]);
    assert.ok(hybridScore(1, 0) > 0);
    assert.equal(keywordScore("weekend rentals", "rentals"), 1);
  });
});

describe("memory file chunks", () => {
  it("keeps a short file as one chunk and splits a long file", () => {
    assert.deepEqual(chunkMemoryText("short"), ["short"]);
    const chunks = chunkMemoryText("a".repeat(2000));
    assert.ok(chunks.length > 1);
    assert.ok(chunks.every((chunk) => chunk.length <= 800));
  });
});

describe("automatic memory policy", () => {
  it("rejects secrets, card numbers, and approval keys", () => {
    assert.equal(looksLikeSecret("the api key is hidden"), true);
    assert.equal(
      isSafeMemoryFact({ content: "Prefers morning calls", key: "call-time" }),
      true
    );
    assert.equal(
      isSafeMemoryFact({
        content: "card 4111111111111111",
        key: "billing",
      }),
      false
    );
    assert.equal(
      isSafeMemoryFact({ content: "approved a send", key: "decision:1" }),
      false
    );
    assert.equal(normalizeMemoryKey("Invoice Copy Sam"), "invoice-copy-sam");
  });
});
