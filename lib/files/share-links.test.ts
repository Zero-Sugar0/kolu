import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import {
  sharedPathname,
  signShareLink,
  verifyShareLink,
} from "@/lib/files/share-links";

before(() => {
  process.env.AUTH_SECRET = "test-secret-for-share-links";
});

describe("share links", () => {
  const path = "uploads/user-1/abc-photo.png";
  const now = 1_000_000;

  it("accepts a signature made for the same path and time", () => {
    const sig = signShareLink(path, now + 60);
    assert.equal(verifyShareLink(path, now + 60, sig, now), true);
  });

  it("rejects a link for a different path", () => {
    const sig = signShareLink(path, now + 60);
    assert.equal(
      verifyShareLink("uploads/user-1/other.png", now + 60, sig, now),
      false
    );
  });

  it("rejects a changed expiry", () => {
    const sig = signShareLink(path, now + 60);
    assert.equal(verifyShareLink(path, now + 9999, sig, now), false);
  });

  it("rejects an expired link", () => {
    const sig = signShareLink(path, now - 1);
    assert.equal(verifyShareLink(path, now - 1, sig, now), false);
  });

  it("rejects a wrong or truncated signature without throwing", () => {
    assert.equal(verifyShareLink(path, now + 60, "nope", now), false);
  });

  it("serves only owned folders", () => {
    assert.equal(sharedPathname(path), path);
    assert.equal(sharedPathname("uploads/user-1/../user-2/x.png"), null);
    assert.equal(sharedPathname("other/user-1/x.png"), null);
  });
});
