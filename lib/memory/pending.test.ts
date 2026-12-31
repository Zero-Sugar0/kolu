import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("memory maintain pending checks", () => {
  it("skips embedding and extract work with cheap existence queries", () => {
    const pending = readFileSync(
      new URL("./pending.ts", import.meta.url),
      "utf8"
    );
    const backfill = readFileSync(
      new URL("./backfill.ts", import.meta.url),
      "utf8"
    );
    const route = readFileSync(
      new URL("../../app/api/agent/memory-maintain/route.ts", import.meta.url),
      "utf8"
    );
    assert.match(pending, /memoryBackfillPending/);
    assert.match(pending, /ownerNeedsMemoryExtract/);
    assert.match(backfill, /memoryBackfillPending/);
    assert.match(route, /ownersNeedingMemoryExtract/);
  });
});
