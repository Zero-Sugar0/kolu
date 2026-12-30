import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseJoinAt, resolveJoinAt } from "./join-at";

describe("join_at", () => {
  it("joins immediately when joinAt is omitted", () => {
    const now = new Date("2026-12-28T12:00:00.000Z");
    const resolved = resolveJoinAt(undefined, now);
    assert.equal(resolved.scheduled, false);
    assert.equal(resolved.iso, now.toISOString());
  });

  it("schedules a future ISO-8601 timestamp", () => {
    const now = new Date("2026-12-28T12:00:00.000Z");
    const resolved = resolveJoinAt("2026-12-28T15:30:00.000Z", now);
    assert.equal(resolved.scheduled, true);
    assert.equal(resolved.iso, "2026-12-28T15:30:00.000Z");
  });

  it("rejects a timestamp that is not ISO-8601", () => {
    assert.equal(parseJoinAt("tomorrow afternoon"), null);
    assert.throws(() => resolveJoinAt("December 28, 2026 3pm"), /ISO-8601/);
  });

  it("rejects a join time in the past", () => {
    const now = new Date("2026-12-28T12:00:00.000Z");
    assert.throws(() => resolveJoinAt("2026-12-28T10:00:00.000Z", now), /past/);
  });
});
