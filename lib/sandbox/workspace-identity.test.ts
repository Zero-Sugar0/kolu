import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getWorkspaceSubpath,
  normalizeWorkspaceKey,
} from "./workspace-identity";

const userA = "123e4567-e89b-42d3-a456-426614174000";
const userB = "123e4567-e89b-42d3-a456-426614174001";
const workspace = "123e4567-e89b-42d3-a456-426614174010";

test("workspace keys are normalized for stable reuse", () => {
  assert.equal(normalizeWorkspaceKey("  Project_A  "), "project_a");
});

test("workspace keys reject path separators and traversal", () => {
  assert.throws(() => normalizeWorkspaceKey("../private"));
  assert.throws(() => normalizeWorkspaceKey("team/project"));
});

test("persistent volume subpaths isolate both users and workspaces", () => {
  assert.equal(
    getWorkspaceSubpath(userA, workspace),
    `users/${userA}/workspaces/${workspace}`
  );
  assert.notEqual(
    getWorkspaceSubpath(userA, workspace),
    getWorkspaceSubpath(userB, workspace)
  );
});

test("workspace subpaths reject non-UUID identities", () => {
  assert.throws(() => getWorkspaceSubpath("../user", workspace));
});
