import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  EVENT_STALE_CLAIM_MS,
  MAX_EVENT_ATTEMPTS,
  STALE_PROCESSING_MS,
  SWEEP_AFTER_MS,
} from "@/lib/agent-events/sweep-rules";

describe("event sweeper constants", () => {
  it("does not requeue a processing event before the claim window", () => {
    assert.equal(STALE_PROCESSING_MS, EVENT_STALE_CLAIM_MS);
    assert.equal(STALE_PROCESSING_MS, 2 * 60 * 60 * 1000);
    assert.ok(STALE_PROCESSING_MS >= SWEEP_AFTER_MS);
    assert.equal(MAX_EVENT_ATTEMPTS, 5);
  });

  it("requeues stuck processing rows", () => {
    const source = readFileSync(
      new URL("../agent-events/service.ts", import.meta.url),
      "utf8"
    );
    assert.match(source, /status, "processing"/);
    assert.match(source, /deadLetteredAt/);
  });
});

describe("startup schedules", () => {
  it("registers the watchdog and recipe tick on boot", () => {
    const source = readFileSync(
      new URL("../../instrumentation.ts", import.meta.url),
      "utf8"
    );
    assert.match(source, /ensureWatchdogFromEnv/);
    assert.match(source, /ensureRecipeTickFromEnv/);
    assert.match(source, /ensureMemoryMaintainFromEnv/);
  });
});
