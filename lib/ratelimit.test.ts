import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  closeRateLimitClients,
  rateLimit,
  resetMemoryRateLimit,
  windowToMs,
} from "./ratelimit";

describe("windowToMs", () => {
  it("converts the window strings the helper accepts", () => {
    assert.equal(windowToMs("15 m"), 900_000);
    assert.equal(windowToMs("1 h"), 3_600_000);
  });
});

describe("rateLimit", () => {
  afterEach(async () => {
    resetMemoryRateLimit();
    await closeRateLimitClients();
    delete process.env.REDIS_URL;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  it("uses the in-memory counter when Redis is unset", async () => {
    delete process.env.REDIS_URL;
    const result = await rateLimit({
      identifier: "local",
      limit: 1,
      prefix: "memory-only",
      window: "15 m",
    });
    assert.equal(result.success, true);
  });

  it("allows requests up to the limit and then refuses", async () => {
    const input = {
      identifier: "203.0.113.10",
      limit: 2,
      prefix: "test-auth",
      window: "15 m" as const,
    };
    assert.equal((await rateLimit(input)).success, true);
    assert.equal((await rateLimit(input)).success, true);
    const blocked = await rateLimit(input);
    assert.equal(blocked.success, false);
    assert.equal(blocked.remaining, 0);
  });

  it("tracks prefixes separately so a bot-protection key cannot starve login", async () => {
    const shared = {
      identifier: "203.0.113.10",
      limit: 1,
      window: "15 m" as const,
    };
    assert.equal(
      (await rateLimit({ ...shared, prefix: "login" })).success,
      true
    );
    assert.equal(
      (await rateLimit({ ...shared, prefix: "bot-protect" })).success,
      true
    );
    assert.equal(
      (await rateLimit({ ...shared, prefix: "login" })).success,
      false
    );
  });

  it("caps guest creation at the configured hourly limit", async () => {
    const input = {
      identifier: "203.0.113.20",
      limit: 3,
      prefix: "guest-create",
      window: "1 h" as const,
    };
    assert.equal((await rateLimit(input)).success, true);
    assert.equal((await rateLimit(input)).success, true);
    assert.equal((await rateLimit(input)).success, true);
    assert.equal((await rateLimit(input)).success, false);
  });
});
