import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MAX_SKEW_MS } from "@/lib/voice/bridge-auth";
import {
  createBridgeReplayGuard,
  createMemoryReplayStore,
  REPLAY_TTL_MS,
} from "@/lib/voice/bridge-replay";

describe("bridge replay guard", () => {
  it("accepts a signature once and refuses a repeat", async () => {
    const guard = createBridgeReplayGuard(createMemoryReplayStore());
    assert.equal(await guard("sig-a"), true);
    assert.equal(await guard("sig-a"), false);
  });

  it("treats different signatures independently", async () => {
    const guard = createBridgeReplayGuard(createMemoryReplayStore());
    assert.equal(await guard("sig-a"), true);
    assert.equal(await guard("sig-b"), true);
  });

  it("keeps a signature for the whole replay window, then forgets it", async () => {
    let clock = 1_000_000;
    const guard = createBridgeReplayGuard(createMemoryReplayStore(() => clock));
    assert.equal(await guard("sig-a"), true);
    clock += REPLAY_TTL_MS - 1;
    assert.equal(await guard("sig-a"), false, "still inside the window");
    clock += 2;
    assert.equal(
      await guard("sig-a"),
      true,
      "after the window it is new again"
    );
  });

  it("covers at least the five-minute skew allowed by the verifier", () => {
    assert.ok(REPLAY_TTL_MS >= MAX_SKEW_MS);
  });

  it("allows the request and warns when the store fails", async () => {
    const warnings: unknown[] = [];
    const original = console.warn;
    console.warn = (...args: unknown[]) => {
      warnings.push(args);
    };
    try {
      const guard = createBridgeReplayGuard({
        setIfAbsent: () => Promise.reject(new Error("redis down")),
      });
      assert.equal(await guard("sig-a"), true);
      assert.equal(warnings.length, 1);
    } finally {
      console.warn = original;
    }
  });
});
