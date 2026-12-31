import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  approvalReminderNoticeKey,
  checkInNoticeKey,
  commitmentWindowNoticeKey,
  followupDigestNoticeKey,
  followupReplyNoticeKey,
  noticeDedupeKey,
  noticeText,
  OWNER_NOTICE_MAX_CHARS,
  OWNER_NOTICES_PER_HOUR,
  weeklyNoticeKey,
  withinNoticeLimit,
} from "@/lib/owner/notice-rules";

describe("withinNoticeLimit", () => {
  it("allows notices until the hourly limit", () => {
    assert.equal(withinNoticeLimit(OWNER_NOTICES_PER_HOUR - 1), true);
    assert.equal(withinNoticeLimit(OWNER_NOTICES_PER_HOUR), false);
  });
});

describe("noticeText", () => {
  it("trims and caps the text", () => {
    assert.equal(noticeText("  hello  "), "hello");
    assert.equal(
      noticeText("a".repeat(OWNER_NOTICE_MAX_CHARS + 50)).length,
      OWNER_NOTICE_MAX_CHARS
    );
  });

  it("refuses an empty notice", () => {
    assert.throws(() => noticeText("   "));
  });
});

describe("notice dedupe keys", () => {
  it("builds one key per check-in slot, week, and commitment window", () => {
    const slot = new Date("2026-12-16T12:30:00.000Z");
    assert.equal(checkInNoticeKey(slot), "check-in:2026-12-16T12:30:00.000Z");
    assert.equal(weeklyNoticeKey("2026-W51"), "weekly:2026-W51");
    assert.equal(
      commitmentWindowNoticeKey(new Date("2026-12-29T10:15:00.000Z")),
      "commitments:2026-12-29T10"
    );
  });

  it("builds one key per follow-up digest, reply, and approval reminder", () => {
    assert.equal(
      followupDigestNoticeKey("meeting:abc"),
      "followup-digest:meeting:abc"
    );
    assert.equal(
      followupReplyNoticeKey({
        contactId: "c1",
        followupKeys: ["meeting:b", "meeting:a"],
      }),
      "followup-reply:c1:meeting:a,meeting:b"
    );
    assert.equal(approvalReminderNoticeKey("appr-1"), "approval-remind:appr-1");
  });

  it("refuses an empty dedupe key", () => {
    assert.throws(() => noticeDedupeKey("   "));
  });
});
