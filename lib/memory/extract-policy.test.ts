import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canReplaceWithExtractedFact,
  chatExtractCursor,
} from "@/lib/memory/extract-policy";

describe("automatic fact overwrite policy", () => {
  it("inserts when the key is new", () => {
    assert.equal(canReplaceWithExtractedFact(null), true);
  });

  it("refreshes a fact that extraction wrote earlier", () => {
    assert.equal(canReplaceWithExtractedFact({ autoSaved: true }), true);
  });

  it("never overwrites an owner- or agent-written fact", () => {
    assert.equal(canReplaceWithExtractedFact({ autoSaved: false }), false);
  });
});

describe("chat extract cursor", () => {
  const latestAt = new Date("2026-12-30T12:00:00.000Z");
  const lastProcessedAt = new Date("2026-12-30T11:00:00.000Z");

  it("stops at the last read message when the page is full", () => {
    assert.equal(
      chatExtractCursor({
        lastProcessedAt,
        latestAt,
        pageWasFull: true,
      }).toISOString(),
      lastProcessedAt.toISOString()
    );
  });

  it("advances to the last read message when the page is short", () => {
    assert.equal(
      chatExtractCursor({
        lastProcessedAt,
        latestAt,
        pageWasFull: false,
      }).toISOString(),
      lastProcessedAt.toISOString()
    );
  });

  it("falls back to the latest message when the page is empty", () => {
    assert.equal(
      chatExtractCursor({
        lastProcessedAt: null,
        latestAt,
        pageWasFull: false,
      }).toISOString(),
      latestAt.toISOString()
    );
  });
});
