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
    assert.match(source, /lt\(column, slot\)/);
    assert.match(source, /checkInNoticeKey/);
  });

  it("logs a truncated pass failure with code and cause", () => {
    const source = readFileSync(
      new URL("../../app/api/agent/daily-check/route.ts", import.meta.url),
      "utf8"
    );
    assert.match(source, /errorMessage: error\.message\.slice\(0, 300\)/);
    assert.match(source, /errorCode:/);
    assert.match(source, /causeName: cause\?\.name/);
    assert.match(source, /causeMessage: cause\?\.message\.slice\(0, 300\)/);
  });
});
