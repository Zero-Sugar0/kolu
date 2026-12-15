import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { inviteExpiry, inviteIsOpen } from "./invite-core";

const now = new Date("2026-12-15T00:00:00Z");
const day = 24 * 60 * 60 * 1000;

describe("invitations", () => {
  it("expires after seven days", () => {
    assert.equal(inviteExpiry(now).getTime() - now.getTime(), 7 * day);
  });

  it("is open only before expiry, and not accepted or cancelled", () => {
    const open = {
      acceptedAt: null,
      expiresAt: new Date(now.getTime() + day),
      revokedAt: null,
    };
    assert.equal(inviteIsOpen(open, now), true);
    assert.equal(
      inviteIsOpen({ ...open, expiresAt: new Date(now.getTime() - 1) }, now),
      false
    );
    assert.equal(inviteIsOpen({ ...open, acceptedAt: now }, now), false);
    assert.equal(inviteIsOpen({ ...open, revokedAt: now }, now), false);
  });
});
