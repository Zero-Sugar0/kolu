import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("forge poll chat post", () => {
  it("upserts one deterministic message per call", () => {
    const source = readFileSync(
      new URL("../../app/api/forge/poll/route.ts", import.meta.url),
      "utf8"
    );
    assert.match(source, /upsertMessage/);
    assert.match(source, /forgePollMessageId/);
    assert.doesNotMatch(source, /crypto\.randomUUID/);
  });
});
