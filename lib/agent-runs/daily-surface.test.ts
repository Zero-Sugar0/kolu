import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("daily check tool surface", () => {
  it("does not merge externalAgentTools into the review run", () => {
    const source = readFileSync(
      new URL("./daily-check.ts", import.meta.url),
      "utf8"
    );
    assert.equal(source.includes("externalAgentTools"), false);
    assert.match(source, /tools: await dailyCheckTools/);
  });
});
