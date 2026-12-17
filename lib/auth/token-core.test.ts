import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  AUTH_TOKEN_LIFETIME_MS,
  hashToken,
  newRawToken,
  normalizeEmail,
  tokenExpiry,
} from "./token-core";

describe("auth tokens", () => {
  it("stores a 64-character hex hash, not the raw token", () => {
    const raw = newRawToken();
    const hash = hashToken(raw);
    assert.match(hash, /^[0-9a-f]{64}$/);
    assert.notEqual(hash, raw);
    assert.equal(hashToken(raw), hash);
  });

  it("makes URL-safe, unique tokens", () => {
    const a = newRawToken();
    const b = newRawToken();
    assert.match(a, /^[A-Za-z0-9_-]{43}$/);
    assert.notEqual(a, b);
  });

  it("expires reset links after an hour and confirmation links after a day", () => {
    const now = new Date("2026-12-15T00:00:00Z");
    assert.equal(
      tokenExpiry("reset_password", now).getTime() - now.getTime(),
      60 * 60 * 1000
    );
    assert.equal(
      tokenExpiry("verify_email", now).getTime() - now.getTime(),
      AUTH_TOKEN_LIFETIME_MS.verify_email
    );
  });

  it("normalises email addresses for lookup", () => {
    assert.equal(normalizeEmail("  Ada@Example.COM "), "ada@example.com");
  });
});
