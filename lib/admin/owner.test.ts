import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isPlatformOwner, normalizeEmail } from "./owner";

describe("isPlatformOwner", () => {
  it("accepts the configured owner", () => {
    assert.equal(
      isPlatformOwner("seyyid225@gmail.com", "seyyid225@gmail.com"),
      true
    );
  });

  it("ignores case and surrounding spaces", () => {
    assert.equal(
      isPlatformOwner("  Seyyid225@Gmail.com ", "seyyid225@gmail.com"),
      true
    );
  });

  it("rejects any other account", () => {
    assert.equal(
      isPlatformOwner("adesrnd@gmail.com", "seyyid225@gmail.com"),
      false
    );
    assert.equal(
      isPlatformOwner("seyyid225@gmail.co", "seyyid225@gmail.com"),
      false
    );
  });

  it("stays closed when no owner is configured", () => {
    assert.equal(isPlatformOwner("seyyid225@gmail.com", ""), false);
    assert.equal(isPlatformOwner("seyyid225@gmail.com", undefined), false);
  });

  it("stays closed for a missing session email", () => {
    assert.equal(isPlatformOwner(null, "seyyid225@gmail.com"), false);
    assert.equal(isPlatformOwner("", ""), false);
  });
});

describe("normalizeEmail", () => {
  it("trims and lowercases", () => {
    assert.equal(normalizeEmail(" A@B.COM "), "a@b.com");
    assert.equal(normalizeEmail(undefined), "");
  });
});
