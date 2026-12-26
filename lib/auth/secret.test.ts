import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { getAuthSecret } from "./secret";

const originalAuth = process.env.AUTH_SECRET;
const originalNextAuth = process.env.NEXTAUTH_SECRET;

afterEach(() => {
  if (originalAuth === undefined) {
    delete process.env.AUTH_SECRET;
  } else {
    process.env.AUTH_SECRET = originalAuth;
  }
  if (originalNextAuth === undefined) {
    delete process.env.NEXTAUTH_SECRET;
  } else {
    process.env.NEXTAUTH_SECRET = originalNextAuth;
  }
});

describe("getAuthSecret", () => {
  it("prefers AUTH_SECRET", () => {
    process.env.AUTH_SECRET = "auth-secret";
    process.env.NEXTAUTH_SECRET = "legacy-secret";
    assert.equal(getAuthSecret(), "auth-secret");
  });

  it("falls back to NEXTAUTH_SECRET", () => {
    delete process.env.AUTH_SECRET;
    process.env.NEXTAUTH_SECRET = "legacy-secret";
    assert.equal(getAuthSecret(), "legacy-secret");
  });

  it("returns undefined when neither secret is set", () => {
    delete process.env.AUTH_SECRET;
    delete process.env.NEXTAUTH_SECRET;
    assert.equal(getAuthSecret(), undefined);
  });
});
