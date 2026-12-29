import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  gmailReplyQuery,
  mailboxMessages,
  messagesHaveReplySince,
  providerMessageIdFromNote,
  threadIdFromResult,
} from "@/lib/followups/reply-rules";

describe("mailbox reply rules", () => {
  it("queries Gmail with epoch seconds instead of a UTC calendar day", () => {
    const since = new Date("2026-12-29T15:30:00.000Z");
    const query = gmailReplyQuery("ama@example.test", since);
    assert.equal(
      query,
      `from:ama@example.test after:${Math.floor(since.getTime() / 1000)}`
    );
    assert.equal(query.includes("2026/12/29"), false);
  });

  it("ignores Gmail messages from earlier the same UTC day", () => {
    const since = new Date("2026-12-29T15:30:00.000Z");
    assert.equal(
      messagesHaveReplySince(
        {
          data: {
            messages: [
              {
                sender: "ama@example.test",
                time: "2026-12-29T09:00:00.000Z",
              },
            ],
          },
        },
        since
      ),
      false
    );
    assert.equal(
      messagesHaveReplySince(
        {
          data: {
            messages: [
              {
                sender: "ama@example.test",
                time: "2026-12-29T16:00:00.000Z",
              },
            ],
          },
        },
        since
      ),
      true
    );
  });

  it("reads Outlook Graph messages from data.value", () => {
    const since = new Date("2026-12-29T15:30:00.000Z");
    const result = {
      data: {
        value: [
          {
            receivedDateTime: "2026-12-29T16:00:00.000Z",
            subject: "Re: quote",
          },
        ],
      },
    };
    assert.equal(mailboxMessages(result).length, 1);
    assert.equal(messagesHaveReplySince(result, since), true);
  });

  it("reads a stored provider message id and thread id", () => {
    assert.equal(
      providerMessageIdFromNote("Sent. Provider message id: abc123."),
      "abc123"
    );
    assert.equal(threadIdFromResult({ data: { threadId: "thr_1" } }), "thr_1");
    assert.equal(
      threadIdFromResult({ data: { conversationId: "conv_1" } }),
      "conv_1"
    );
  });
});
