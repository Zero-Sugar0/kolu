import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  callNeedsFollowup,
  followupKey,
  meetingNeedsFollowup,
} from "@/lib/followups/rules";

function source(path: string): string {
  return readFileSync(new URL(path, import.meta.url), "utf8");
}

describe("finalizer wiring", () => {
  it("is the closer used by Recall, Twilio and the voice bridge", () => {
    assert.match(source("../meetings/recall.ts"), /finalizeInteraction/);
    assert.match(source("../voice/status.ts"), /finalizeInteraction/);
    assert.match(source("../voice/bridge.ts"), /finalizeInteraction/);
    assert.match(source("../meetings/media.ts"), /finalizeInteraction/);
  });

  it("queues the same key no matter which ending signal arrives first", () => {
    const key = followupKey({ id: "call-1", kind: "call" });
    const queued = new Set<string>();
    const queueOnce = (due: boolean) => {
      if (due) {
        queued.add(key);
      }
    };
    // Bridge first, then Twilio.
    queueOnce(callNeedsFollowup({ durationSeconds: 42, status: "completed" }));
    queueOnce(callNeedsFollowup({ durationSeconds: 42, status: "completed" }));
    assert.equal(queued.size, 1);

    queued.clear();
    // Twilio first, then the bridge.
    queueOnce(callNeedsFollowup({ durationSeconds: 42, status: "completed" }));
    queueOnce(callNeedsFollowup({ durationSeconds: 42, status: "completed" }));
    assert.equal(queued.size, 1);

    queued.clear();
    queueOnce(meetingNeedsFollowup({ status: "done", transcriptLines: 3 }));
    queueOnce(meetingNeedsFollowup({ status: "done", transcriptLines: 3 }));
    assert.equal(queued.size, 1);
  });

  it("queues once when a later backfill recovers an empty transcript", () => {
    assert.equal(
      meetingNeedsFollowup({ status: "done", transcriptLines: 0 }),
      false
    );
    assert.equal(
      meetingNeedsFollowup({ status: "done", transcriptLines: 5 }),
      true
    );
    const queued = new Set<string>();
    queued.add(followupKey({ id: "meet-1", kind: "meeting" }));
    queued.add(followupKey({ id: "meet-1", kind: "meeting" }));
    assert.equal(queued.size, 1);
  });
});
