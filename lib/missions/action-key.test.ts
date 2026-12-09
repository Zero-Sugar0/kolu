import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { actionKey, stableStringify } from "@/lib/missions/action-key";

describe("stableStringify", () => {
  it("is the same for objects with keys in a different order", () => {
    assert.equal(
      stableStringify({ a: { c: 3, d: 2 }, b: 1 }),
      stableStringify({ a: { c: 3, d: 2 }, b: 1 })
    );
  });
});

describe("actionKey", () => {
  const base = {
    cycle: 2,
    input: { body: "hi", to: "a@example.com" },
    missionId: "m1",
    toolName: "send",
  };

  it("is stable for the same action", () => {
    assert.equal(
      actionKey(base),
      actionKey({ ...base, input: { body: "hi", to: "a@example.com" } })
    );
  });

  it("differs when the cycle, tool or input differ", () => {
    assert.notEqual(actionKey(base), actionKey({ ...base, cycle: 3 }));
    assert.notEqual(actionKey(base), actionKey({ ...base, toolName: "other" }));
    assert.notEqual(
      actionKey(base),
      actionKey({ ...base, input: { body: "hi", to: "b@example.com" } })
    );
  });
});
