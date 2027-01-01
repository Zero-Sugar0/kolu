import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  chainDelaySeconds,
  chaseDelayDays,
  chaseTimerIdempotencyKey,
  chaseTimerKey,
  commitmentIsClosed,
  DEFAULT_FOLLOWUP_TIME_ZONE,
  escalationDelayDays,
  followupCheckTitle,
  formatDisplayPhone,
  formatReminderLastSent,
  isBusinessHours,
  loopIsComplete,
  matchExternalContact,
  nextBusinessInstant,
  nextOwnerDaytimeInstant,
  nextOwnerReminderAt,
  ownerReminderSentRecently,
  ownerTimeZone,
  readableFollowupLabel,
  reminderSourceKey,
} from "@/lib/followups/chase-rules";

describe("chase rules", () => {
  it("builds the idempotent timer key", () => {
    assert.equal(
      chaseTimerKey("meeting:abc", "meeting:abc:0", "pre_due"),
      "meeting:abc:meeting:abc:0:pre_due"
    );
  });

  it("uses the standard cadence of 1 then 3 days", () => {
    assert.equal(chaseDelayDays("standard", 1), 1);
    assert.equal(chaseDelayDays("standard", 2), 3);
  });

  it("defaults an unset time zone to Africa/Accra", () => {
    assert.equal(ownerTimeZone(null), DEFAULT_FOLLOWUP_TIME_ZONE);
  });

  it("does not treat Saturday as business hours", () => {
    const saturday = new Date("2026-12-26T10:00:00.000Z");
    assert.equal(isBusinessHours(saturday, "Africa/Accra"), false);
    const next = nextBusinessInstant(saturday, "Africa/Accra");
    assert.equal(isBusinessHours(next, "Africa/Accra"), true);
  });

  it("chains waits longer than 7 days", () => {
    assert.equal(chainDelaySeconds(8 * 24 * 60 * 60) !== null, true);
    assert.equal(chainDelaySeconds(60), null);
  });

  it("treats a done linked task as closed", () => {
    assert.equal(
      commitmentIsClosed({ status: "open", taskStatus: "done" }),
      true
    );
  });

  it("does not close a commitment just because the linked approval was sent", () => {
    assert.equal(
      commitmentIsClosed({ approvalStatus: "sent", status: "open" }),
      false
    );
  });

  it("does not close a commitment when a linked calendar event has started", () => {
    assert.equal(
      commitmentIsClosed({
        calendarStartsAt: new Date("2026-12-01T10:00:00.000Z"),
        calendarStatus: "active",
        status: "open",
      }),
      false
    );
    assert.equal(
      commitmentIsClosed({
        calendarStartsAt: new Date("2026-12-01T10:00:00.000Z"),
        calendarStatus: "cancelled",
        status: "open",
      }),
      true
    );
  });

  it("reuses one timer key for later hops and deferrals", () => {
    const fireAt = new Date("2026-12-29T08:00:00.000Z");
    const first = chaseTimerIdempotencyKey({
      commitmentKey: "meeting:abc:0",
      followupKey: "meeting:abc",
      hop: 0,
      stage: "pre_due",
      targetAt: fireAt,
    });
    const secondHop = chaseTimerIdempotencyKey({
      commitmentKey: "meeting:abc:0",
      followupKey: "meeting:abc",
      hop: 1,
      stage: "pre_due",
      targetAt: fireAt,
    });
    const onDue = chaseTimerIdempotencyKey({
      commitmentKey: "meeting:abc:0",
      followupKey: "meeting:abc",
      hop: 0,
      stage: "on_due",
      targetAt: fireAt,
    });
    const deferred = chaseTimerIdempotencyKey({
      commitmentKey: "meeting:abc:0",
      deferredAt: fireAt,
      followupKey: "meeting:abc",
      hop: 0,
      stage: "on_due",
      targetAt: fireAt,
    });
    assert.equal(first, secondHop);
    assert.notEqual(first, onDue);
    assert.equal(onDue, deferred);
  });

  it("links a single contact only for a generic external assignee", () => {
    const alice = { id: "alice", name: "Alice" };
    assert.equal(
      matchExternalContact({
        assignee: "Bob",
        assigneeType: "external",
        contacts: [alice],
      }),
      null
    );
    assert.equal(
      matchExternalContact({
        assignee: "Owner",
        assigneeType: "owner",
        contacts: [alice],
      }),
      null
    );
    assert.equal(
      matchExternalContact({
        assignee: "",
        assigneeType: "external",
        contacts: [alice],
      })?.id,
      "alice"
    );
  });

  it("waits the second-chase cadence before escalation", () => {
    assert.equal(escalationDelayDays("standard"), 3);
    assert.equal(escalationDelayDays("relaxed"), 5);
  });

  it("keeps owner reminders at least four hours apart", () => {
    const now = new Date("2026-12-31T10:15:00.000Z");
    assert.equal(ownerReminderSentRecently(null, now), false);
    assert.equal(
      ownerReminderSentRecently(new Date("2026-12-31T08:00:00.000Z"), now),
      true
    );
    assert.equal(
      ownerReminderSentRecently(new Date("2026-12-31T06:15:00.000Z"), now),
      false
    );
  });

  it("defers a night owner reminder to 8 AM in Accra", () => {
    const night = new Date("2026-12-31T21:10:00.000Z");
    const next = nextOwnerDaytimeInstant(night, "Africa/Accra");
    assert.equal(next.toISOString(), "2027-01-01T08:00:00.000Z");
    const later = nextOwnerReminderAt(
      new Date("2026-12-31T18:00:00.000Z"),
      new Date("2026-12-31T21:10:00.000Z"),
      "Africa/Accra"
    );
    assert.equal(later.toISOString(), "2027-01-01T08:00:00.000Z");
  });

  it("groups old spent timer keys and writes a readable follow-up title", () => {
    assert.equal(
      reminderSourceKey({
        idempotencyKey:
          "call:abc:call:abc:0:on_due:hop:0:2026-12-31T08:00:00.000Z:spent:1",
        payload: JSON.stringify({
          commitmentKey: "call:abc:0",
          followupKey: "call:abc",
          stage: "on_due",
        }),
      }),
      "call:abc:call:abc:0:on_due"
    );
    assert.equal(
      followupCheckTitle({
        contactName: "Ama",
        followupKey: "call:30c34b2d-b400-0000-0000-000000000000",
      }),
      "Follow-up check: call with Ama"
    );
    assert.equal(
      formatDisplayPhone("+233201112233"),
      "+233\u00a020\u00a0111\u00a02233"
    );
    assert.equal(
      followupCheckTitle({
        followupKey: "call:30c34b2d-b400-0000-0000-000000000000",
        phone: "+233201112233",
      }),
      "Follow-up check: call with +233\u00a020\u00a0111\u00a02233"
    );
    assert.equal(
      formatReminderLastSent(
        "2026-12-31T11:00:00.000Z",
        "Africa/Accra",
        new Date("2026-12-31T18:00:00.000Z")
      ),
      "11:00 AM"
    );
    assert.equal(
      formatReminderLastSent(
        "2026-12-31T11:00:00.000Z",
        "Africa/Accra",
        new Date("2027-01-01T12:00:00.000Z")
      ),
      "Dec 31, 11:00 AM"
    );
    assert.equal(
      readableFollowupLabel(
        "Follow-up check: call:30c34b2d-b400-0000-0000-000000000000"
      ),
      "Follow-up check: call"
    );
  });

  it("closes the loop only when escalations are acknowledged", () => {
    assert.equal(
      loopIsComplete([{ acknowledgedAt: null, status: "escalated" }]),
      false
    );
    assert.equal(
      loopIsComplete([{ acknowledgedAt: new Date(), status: "escalated" }]),
      true
    );
  });
});
