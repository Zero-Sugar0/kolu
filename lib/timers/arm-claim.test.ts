import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("arm timer claim", () => {
  it("claims an arm timer before scheduling the reminder", () => {
    const source = readFileSync(
      new URL("../../app/api/agent/callback/route.ts", import.meta.url),
      "utf8"
    );
    assert.match(source, /claimArmTimer/);
    assert.match(source, /releaseTimerForRetry\(timer.id, "arm failed"\)/);
  });
});
