import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LEASE_MS } from "@/lib/followups/lease";
import {
  followupNeedsSweep,
  interactionNeedsSweep,
} from "@/lib/followups/sweep-rules";

const now = new Date("2026-12-10T12:00:00Z");

describe("followupNeedsSweep", () => {
  it("requeues a failed follow-up that still has attempts left", () => {
    assert.equal(
      followupNeedsSweep(
        {
          attempts: 1,
          key: "meeting:abc",
          status: "failed",
          updatedAt: now,
        },
        now
      ),
      true
    );
  });

  it("leaves an exhausted failed follow-up alone", () => {
    assert.equal(
      followupNeedsSweep(
        {
          attempts: 5,
          key: "meeting:abc",
          status: "failed",
          updatedAt: now,
        },
        now
      ),
      false
    );
  });

  it("requeues a running job past the lease", () => {
    assert.equal(
      followupNeedsSweep(
        {
          attempts: 1,
          key: "call:abc",
          status: "running",
          updatedAt: new Date(now.getTime() - LEASE_MS),
        },
        now
      ),
      true
    );
  });

  it("leaves a fresh running job alone", () => {
    assert.equal(
      followupNeedsSweep(
        { attempts: 1, key: "call:abc", status: "running", updatedAt: now },
        now
      ),
      false
    );
  });
});

describe("interactionNeedsSweep", () => {
  it("queues an ended interaction that has no follow-up yet", () => {
    assert.equal(
      interactionNeedsSweep({
        due: true,
        hasFollowup: false,
        key: "meeting:abc",
      }),
      true
    );
    assert.equal(
      interactionNeedsSweep({
        due: true,
        hasFollowup: true,
        key: "meeting:abc",
      }),
      false
    );
  });
});
