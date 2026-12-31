import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canClaimRecipeRun, RECIPE_LEASE_MS } from "@/lib/recipes/lease";

const now = new Date("2026-12-31T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);

describe("canClaimRecipeRun", () => {
  it("claims a queued or failed run", () => {
    assert.equal(
      canClaimRecipeRun({ status: "queued", updatedAt: now }, now),
      true
    );
    assert.equal(
      canClaimRecipeRun({ status: "failed", updatedAt: now }, now),
      true
    );
  });

  it("does not claim a run whose lease is still live", () => {
    assert.equal(
      canClaimRecipeRun({ status: "running", updatedAt: ago(60_000) }, now),
      false
    );
  });

  it("takes over a running run whose lease has expired", () => {
    assert.equal(
      canClaimRecipeRun(
        { status: "running", updatedAt: ago(RECIPE_LEASE_MS) },
        now
      ),
      true
    );
  });

  it("never claims a finished run", () => {
    assert.equal(
      canClaimRecipeRun(
        { status: "succeeded", updatedAt: ago(RECIPE_LEASE_MS) },
        now
      ),
      false
    );
  });
});
