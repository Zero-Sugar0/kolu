import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { skillVisibleInContext } from "@/lib/skills/context";

describe("skill context", () => {
  it("sees a loaded skill and a pre-loaded skill", () => {
    assert.equal(
      skillVisibleInContext("gmail", '{"skill":"gmail","body":"steps"}'),
      true
    );
    assert.equal(
      skillVisibleInContext("gmail", "## Pre-loaded skill: gmail\n\nsteps"),
      true
    );
    assert.equal(
      skillVisibleInContext("gmail", "compacted summary without the skill"),
      false
    );
  });
});
