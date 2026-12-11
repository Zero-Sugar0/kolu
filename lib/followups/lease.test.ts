import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canClaim,
  LEASE_MS,
  transcriptSettling,
  unconfirmedSteps,
} from "@/lib/followups/lease";

const now = new Date("2026-12-10T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);

describe("canClaim", () => {
  it("claims a queued follow-up", () => {
    assert.equal(canClaim({ status: "queued", updatedAt: now }, now), true);
  });

  it("does not claim a follow-up another worker is still running", () => {
    assert.equal(
      canClaim({ status: "running", updatedAt: ago(30_000) }, now),
      false
    );
  });

  it("takes over a running follow-up whose lease has expired", () => {
    assert.equal(
      canClaim({ status: "running", updatedAt: ago(LEASE_MS) }, now),
      true
    );
  });

  it("never claims a finished or failed follow-up", () => {
    assert.equal(
      canClaim({ status: "done", updatedAt: ago(LEASE_MS * 10) }, now),
      false
    );
    assert.equal(
      canClaim({ status: "failed", updatedAt: ago(LEASE_MS * 10) }, now),
      false
    );
  });
});

describe("transcriptSettling", () => {
  it("waits while the transcript changed a moment ago", () => {
    assert.equal(transcriptSettling(ago(10_000), now), true);
  });

  it("plans once the transcript has been quiet long enough", () => {
    assert.equal(transcriptSettling(ago(120_000), now), false);
  });
});

describe("unconfirmedSteps", () => {
  it("reports steps started but never confirmed finished", () => {
    assert.deepEqual(unconfirmedSteps([0, 1, 2], [0, 1]), [2]);
  });

  it("reports nothing when every started step finished", () => {
    assert.deepEqual(unconfirmedSteps([0, 1], [0, 1]), []);
  });
});
