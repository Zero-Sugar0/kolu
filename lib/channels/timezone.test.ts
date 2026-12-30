import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

describe("channel turn time zone", () => {
  it("passes the owner zone into the durable channel tool context", () => {
    const source = readFileSync(
      join(process.cwd(), "lib/channels/durable-turn.ts"),
      "utf8"
    );
    assert.match(source, /timeZone: ownerTimeZone/);
    assert.match(source, /getUserTimeZone/);
  });
});
