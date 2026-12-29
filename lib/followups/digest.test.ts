import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { followupDigestText } from "@/lib/followups/digest";
import { shouldSuppressCallEndNotice } from "@/lib/followups/rules";
import { OWNER_NOTICE_MAX_CHARS } from "@/lib/owner/notice-rules";

describe("followupDigestText", () => {
  it("names the interaction, goal, owners and a follow-up link", () => {
    const text = followupDigestText({
      commitments: [
        {
          assignee: "Derek",
          assigneeType: "teammate",
          description: "Send the policy",
          dueAt: "2026-12-20T00:00:00.000Z",
        },
      ],
      decisions: ["Renew for a year"],
      key: "meeting:abc",
      label: "Meeting · Renewal",
      link: "https://app.example/workbook?tab=followups&item=meeting%3Aabc",
      outcome: {
        evidence: "They agreed to renew.",
        openQuestions: [],
        result: "achieved",
      },
      summary: "Agreed to renew.",
    });
    assert.match(text, /Meeting · Renewal/);
    assert.match(text, /Goal: achieved/);
    assert.match(text, /Derek/);
    assert.match(text, /https:\/\/app.example\/workbook\?tab=followups/);
    assert.ok(text.length <= OWNER_NOTICE_MAX_CHARS);
  });
});

describe("shouldSuppressCallEndNotice", () => {
  it("suppresses the overlapping end notice when a digest will follow", () => {
    assert.equal(
      shouldSuppressCallEndNotice({
        durationSeconds: 40,
        status: "completed",
      }),
      true
    );
    assert.equal(
      shouldSuppressCallEndNotice({
        durationSeconds: 0,
        status: "no_answer",
      }),
      false
    );
  });
});
