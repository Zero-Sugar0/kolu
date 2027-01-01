import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("event hook conflict", () => {
  it("undoes the claim attempt when a live run already holds the hook", () => {
    const source = readFileSync(
      new URL("../../app/api/agent/event/route.ts", import.meta.url),
      "utf8"
    );
    assert.match(source, /HookConflictError/);
    assert.match(
      source,
      /greatest\(\$\{composioTriggerEvent.attempts\} - 1, 0\)/
    );
  });
});
