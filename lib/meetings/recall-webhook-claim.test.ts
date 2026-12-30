import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isLiveRecallEvent,
  recallEventAlreadySettled,
  recallEventClaimable,
  recallWords,
} from "@/lib/meetings/recall-webhook-claim";

describe("recall webhook claim", () => {
  const now = new Date("2026-12-28T09:00:00.000Z");

  it("treats a processed event as settled", () => {
    assert.equal(recallEventAlreadySettled("processed"), true);
    assert.equal(recallEventAlreadySettled("queued"), false);
  });

  it("lets a queued or pending event be claimed", () => {
    assert.equal(recallEventClaimable("pending", now, now), true);
    assert.equal(recallEventClaimable("queued", now, now), true);
  });

  it("does not reclaim a fresh in-flight event", () => {
    assert.equal(recallEventClaimable("processing", now, now), false);
  });

  it("reclaims a processing event after the stale window", () => {
    const stale = new Date(now.getTime() - 3 * 60 * 1000);
    assert.equal(recallEventClaimable("processing", stale, now), true);
  });

  it("treats transcript and chat as live meeting events", () => {
    assert.equal(isLiveRecallEvent("transcript.data"), true);
    assert.equal(isLiveRecallEvent("participant_events.chat_message"), true);
    assert.equal(isLiveRecallEvent("participant_events.speech_on"), false);
    assert.equal(isLiveRecallEvent("bot.done"), false);
  });

  it("ignores transcript words that are not an array", () => {
    assert.deepEqual(recallWords(undefined), []);
    assert.deepEqual(recallWords({ text: "Hi" }), []);
    assert.deepEqual(recallWords([{ text: "Hi" }]), [{ text: "Hi" }]);
  });
});
