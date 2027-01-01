import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("composio webhook mail reply", () => {
  it("does not swallow a failed mail-reply handler", () => {
    const source = readFileSync(
      new URL("../../app/api/webhooks/composio/route.ts", import.meta.url),
      "utf8"
    );
    assert.match(source, /await handleMailTriggerReply/);
    assert.doesNotMatch(source, /handleMailTriggerReply\([\s\S]*?\)\.catch/);
    assert.match(source, /status: 500/);
  });
});
