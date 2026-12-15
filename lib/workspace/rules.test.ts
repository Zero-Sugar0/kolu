import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canChangeRole,
  canGrantAdmin,
  canInvite,
  canManageBilling,
  canManageTeam,
  canRemove,
  isGrantableRole,
  isWorkspaceRole,
} from "./rules";

describe("workspace roles", () => {
  it("lets the owner and admins manage the team, and only the owner manage billing", () => {
    assert.equal(canManageTeam("owner"), true);
    assert.equal(canManageTeam("admin"), true);
    assert.equal(canManageTeam("member"), false);
    assert.equal(canManageBilling("owner"), true);
    assert.equal(canManageBilling("admin"), false);
    assert.equal(canManageBilling("member"), false);
  });

  it("grants admin only from the owner", () => {
    assert.equal(canGrantAdmin("owner"), true);
    assert.equal(canGrantAdmin("admin"), false);
  });

  it("limits invitations: admins invite members, the owner invites admins too", () => {
    assert.equal(canInvite("owner", "admin"), true);
    assert.equal(canInvite("owner", "member"), true);
    assert.equal(canInvite("admin", "member"), true);
    assert.equal(canInvite("admin", "admin"), false);
    assert.equal(canInvite("member", "member"), false);
  });

  it("removes members: the owner removes anyone but themselves, admins remove members only", () => {
    assert.equal(canRemove("owner", "admin"), true);
    assert.equal(canRemove("owner", "member"), true);
    assert.equal(canRemove("owner", "owner"), false);
    assert.equal(canRemove("admin", "member"), true);
    assert.equal(canRemove("admin", "admin"), false);
    assert.equal(canRemove("admin", "owner"), false);
    assert.equal(canRemove("member", "member"), false);
  });

  it("changes roles only as the owner, never the owner's", () => {
    assert.equal(canChangeRole("owner", "member"), true);
    assert.equal(canChangeRole("owner", "admin"), true);
    assert.equal(canChangeRole("owner", "owner"), false);
    assert.equal(canChangeRole("admin", "member"), false);
    assert.equal(canChangeRole("member", "member"), false);
  });

  it("accepts only known role names from forms", () => {
    assert.equal(isWorkspaceRole("owner"), true);
    assert.equal(isWorkspaceRole("superuser"), false);
    assert.equal(isGrantableRole("admin"), true);
    assert.equal(isGrantableRole("owner"), false);
  });
});
