import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeSources, sourceInstruction } from "@/lib/autopilot/sources";

describe("normalizeSources", () => {
  it("keeps known sources in a fixed order, with no repeats", () => {
    assert.deepEqual(normalizeSources(["seo", "people", "seo", "nope"]), [
      "people",
      "seo",
    ]);
    assert.deepEqual(normalizeSources(undefined), []);
  });
});

describe("sourceInstruction", () => {
  it("names the allowed sources and forbids the rest", () => {
    const text = sourceInstruction(["enrichment"]);
    assert.match(text, /Contact enrichment/);
    assert.match(text, /do not use any other external source/);
  });
  it("forbids external sources when none are allowed", () => {
    assert.match(
      sourceInstruction([]),
      /none of the external sources are allowed/
    );
  });
});
