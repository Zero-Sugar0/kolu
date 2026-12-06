import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  noticeText,
  OWNER_NOTICE_MAX_CHARS,
  OWNER_NOTICES_PER_HOUR,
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
