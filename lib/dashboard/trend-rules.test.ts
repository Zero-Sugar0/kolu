import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isNotableDrop, weekKey } from "@/lib/dashboard/trend-rules";

describe("isNotableDrop", () => {
  it("flags a drop of 40% or more against a busy week", () => {
    assert.equal(isNotableDrop(6, 10), true);
    assert.equal(isNotableDrop(3, 10), true);
  });

  it("does not flag a smaller drop", () => {
    assert.equal(isNotableDrop(7, 10), false);
  });

  it("does not flag a quiet week, where the change would mean little", () => {
    assert.equal(isNotableDrop(0, 4), false);
  });

  it("does not flag an increase", () => {
    assert.equal(isNotableDrop(12, 10), false);
  });
});

describe("weekKey", () => {
  it("names the Monday that starts the week, so it stays the same all week", () => {
    assert.equal(weekKey(new Date("2026-12-16T10:00:00Z")), "2026-12-14");
    assert.equal(weekKey(new Date("2026-12-20T23:00:00Z")), "2026-12-14");
    assert.equal(weekKey(new Date("2026-12-21T01:00:00Z")), "2026-12-21");
  });
});
