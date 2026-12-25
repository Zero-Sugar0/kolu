import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canManageTeam } from "@/lib/workspace/rules";

describe("operations RBAC", () => {
  it("lets owners and admins manage the console", () => {
    assert.equal(canManageTeam("owner"), true);
    assert.equal(canManageTeam("admin"), true);
  });

  it("keeps members read-only", () => {
    assert.equal(canManageTeam("member"), false);
  });
});
