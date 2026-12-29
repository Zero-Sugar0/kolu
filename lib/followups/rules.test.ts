import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  callHasConversation,
  callNeedsFollowup,
  FOLLOWUP_DELAY_SECONDS,
  followupKey,
  meetingNeedsFollowup,
} from "@/lib/followups/rules";

describe("FOLLOWUP_DELAY_SECONDS", () => {
  it("waits a few minutes, not seconds and not an hour", () => {
    assert.ok(FOLLOWUP_DELAY_SECONDS >= 120, "at least two minutes");
    assert.ok(FOLLOWUP_DELAY_SECONDS <= 600, "at most ten minutes");
  });
});

describe("followupKey", () => {
  it("keeps meetings and calls apart even when the ids match", () => {
    assert.equal(followupKey({ id: "abc", kind: "meeting" }), "meeting:abc");
    assert.equal(followupKey({ id: "abc", kind: "call" }), "call:abc");
  });
});

describe("meetingNeedsFollowup", () => {
  it("is due once processing is done and something was said", () => {
    assert.equal(
      meetingNeedsFollowup({ status: "done", transcriptLines: 4 }),
      true
    );
  });

  it("is not due while the meeting is still running", () => {
    assert.equal(
      meetingNeedsFollowup({ status: "live", transcriptLines: 4 }),
      false
    );
    assert.equal(
      meetingNeedsFollowup({ status: "call_ended", transcriptLines: 4 }),
      false
    );
  });

  it("is due when a fatal meeting still has transcript lines", () => {
    assert.equal(
      meetingNeedsFollowup({ status: "fatal", transcriptLines: 4 }),
      true
    );
  });

  it("is not due when nobody spoke", () => {
    assert.equal(
      meetingNeedsFollowup({ status: "done", transcriptLines: 0 }),
      false
    );
    assert.equal(
      meetingNeedsFollowup({ status: "fatal", transcriptLines: 0 }),
      false
    );
  });
});

describe("callNeedsFollowup", () => {
  it("is due for an answered call that talked", () => {
    assert.equal(
      callNeedsFollowup({ durationSeconds: 95, status: "completed" }),
      true
    );
  });

  it("is not due for missed, busy or failed calls", () => {
    assert.equal(
      callNeedsFollowup({ durationSeconds: 0, status: "completed" }),
      false
    );
    assert.equal(
      callNeedsFollowup({
        durationSeconds: 0,
        status: "completed",
        transcriptLines: 2,
      }),
      true
    );
    assert.equal(
      callNeedsFollowup({ durationSeconds: 0, status: "no_answer" }),
      false
    );
    assert.equal(
      callNeedsFollowup({ durationSeconds: 30, status: "failed" }),
      false
    );
    assert.equal(
      callHasConversation({
        durationSeconds: 0,
        messageCount: 1,
        status: "completed",
      }),
      true
    );
  });
});
