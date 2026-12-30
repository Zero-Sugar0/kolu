import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { TURN_LOCK_STALE_MS } from "@/lib/chat/turn-lock";

describe("per-chat turn lock", () => {
  it("uses a stale window so a dead run cannot block a chat forever", () => {
    assert.equal(TURN_LOCK_STALE_MS, 10 * 60 * 1000);
  });

  it("is claimed by the web chat route", () => {
    const source = readFileSync(
      join(process.cwd(), "app/(chat)/api/chat/route.ts"),
      "utf8"
    );
    assert.match(source, /claimChatTurn/);
    assert.match(source, /status: 409/);
  });

  it("does not let a channel approval pause block the webhook forever", () => {
    const source = readFileSync(
      join(process.cwd(), "lib/channels/durable-turn.ts"),
      "utf8"
    );
    assert.match(source, /Promise.race/);
    assert.match(source, /waiting for your approval/);
  });
});
