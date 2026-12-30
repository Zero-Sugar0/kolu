import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("mission follow-up tools", () => {
  it("includes followupList in the default mission tool set", () => {
    const source = readFileSync(
      new URL("./native-tools.ts", import.meta.url),
      "utf8"
    );
    assert.match(source, /createFollowupTools/);
  });
});
