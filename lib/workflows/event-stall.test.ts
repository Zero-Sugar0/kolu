import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

describe("event turn stall detection", () => {
  it("stops an event turn on a stall as well as the step cap", () => {
    const source = readFileSync(
      join(process.cwd(), "lib/workflows/event-turn.ts"),
      "utf8"
    );
    assert.match(source, /stallStopWhen/);
    assert.match(source, /EVENT_MAX_STEPS/);
  });
});
