import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canDeleteWorkspaceChats,
  memberUserId,
  workspaceManagerId,
} from "./member-access";

const guest = {
  user: { id: "guest-1", role: "owner" as const, type: "guest" },
};
const owner = {
  user: { id: "owner-1", role: "owner" as const, type: "regular" },
};
const admin = {
  user: { id: "owner-1", role: "admin" as const, type: "regular" },
};
const member = {
  user: { id: "owner-1", role: "member" as const, type: "regular" },
};

describe("member API access", () => {
  it("rejects guests even though a guest session is labelled owner", () => {
    assert.equal(memberUserId(guest), null);
    assert.equal(workspaceManagerId(guest), null);
    assert.equal(memberUserId(null), null);
    assert.equal(memberUserId({ user: { type: "regular" } }), null);
  });

  it("lets a signed-in workspace account through", () => {
    assert.equal(memberUserId(owner), "owner-1");
    assert.equal(memberUserId(admin), "owner-1");
    assert.equal(memberUserId(member), "owner-1");
  });

  it("lets only the owner and admins change owner-wide settings", () => {
    assert.equal(workspaceManagerId(owner), "owner-1");
    assert.equal(workspaceManagerId(admin), "owner-1");
    assert.equal(workspaceManagerId(member), null);
  });

  it("lets guests clear their own chats, and blocks members from wiping the workspace", () => {
    assert.equal(canDeleteWorkspaceChats(guest), true);
    assert.equal(canDeleteWorkspaceChats(owner), true);
    assert.equal(canDeleteWorkspaceChats(admin), true);
    assert.equal(canDeleteWorkspaceChats(member), false);
    assert.equal(canDeleteWorkspaceChats(null), false);
  });
});
