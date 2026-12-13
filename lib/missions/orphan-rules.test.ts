import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isOrphanedRun, ORPHAN_AFTER_MS } from "@/lib/missions/orphan-rules";

const claimedAt = new Date("2026-12-01T10:00:00Z");
const later = new Date(claimedAt.getTime() + ORPHAN_AFTER_MS);

describe("isOrphanedRun", () => {
  it("treats a run that never began as orphaned after the grace period", () => {
    assert.equal(
      isOrphanedRun({
        claimedAt,
        legacyStarts: 0,
        now: later,
        ownStarts: 0,
        startAt: null,
      }),
      true
    );
  });

  it("waits inside the grace period", () => {
    const soon = new Date(claimedAt.getTime() + ORPHAN_AFTER_MS - 1);
    assert.equal(
      isOrphanedRun({
        claimedAt,
        legacyStarts: 0,
        now: soon,
        ownStarts: 0,
        startAt: null,
      }),
      false
    );
  });

  it("is not orphaned once its own start is recorded", () => {
    assert.equal(
      isOrphanedRun({
        claimedAt,
        legacyStarts: 0,
        now: later,
        ownStarts: 1,
        startAt: null,
      }),
      false
    );
  });

  it("never restarts a mission from before run ids were recorded", () => {
    assert.equal(
      isOrphanedRun({
        claimedAt,
        legacyStarts: 1,
        now: later,
        ownStarts: 0,
        startAt: null,
      }),
      false
    );
  });

  it("does not restart a mission scheduled for later", () => {
    const startAt = new Date(later.getTime() + 7 * 24 * 60 * 60 * 1000);
    assert.equal(
      isOrphanedRun({
        claimedAt,
        legacyStarts: 0,
        now: later,
        ownStarts: 0,
        startAt,
      }),
      false
    );
  });
});
