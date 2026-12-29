import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatMeetingTranscriptText,
  formatSpeakerTimelineText,
  RECALL_BOT_PARTICIPANT_ID,
  resolveTranscriptSpeaker,
  shouldReplaceStoredTranscript,
  storedTranscriptLines,
  utterancesFromRecallTranscript,
} from "./transcript-format";

describe("utterancesFromRecallTranscript", () => {
  it("converts Recall speaker turns into stored meeting segments", () => {
    const lines = utterancesFromRecallTranscript([
      {
        language_code: "en",
        participant: { id: 7, name: "Ama" },
        words: [
          {
            end_timestamp: { relative: 1.4 },
            start_timestamp: {
              absolute: "2026-12-01T15:00:01.000Z",
              relative: 0.8,
            },
            text: "Hello",
          },
          {
            end_timestamp: { relative: 1.8 },
            start_timestamp: { relative: 1.4 },
            text: ",",
          },
          {
            end_timestamp: { relative: 2.2 },
            start_timestamp: { relative: 1.8 },
            text: "Yed",
          },
        ],
      },
    ]);

    assert.equal(lines.length, 1);
    assert.equal(lines.at(0)?.speaker, "Ama");
    assert.equal(lines.at(0)?.text, "Hello, Yed");
    assert.equal(lines.at(0)?.participantId, 7);
    assert.equal(lines.at(0)?.startSeconds, 0.8);
    assert.equal(lines.at(0)?.endSeconds, 2.2);
    assert.equal(lines.at(0)?.receivedAt, "2026-12-01T15:00:01.000Z");
  });

  it("skips empty turns and ignores a non-array payload", () => {
    assert.deepEqual(utterancesFromRecallTranscript(null), []);
    assert.deepEqual(
      utterancesFromRecallTranscript([
        { participant: { name: "Ama" }, words: [] },
      ]),
      []
    );
  });

  it("labels the meeting bot when Recall returns a null name", () => {
    const lines = utterancesFromRecallTranscript(
      [
        {
          participant: { id: RECALL_BOT_PARTICIPANT_ID, name: null },
          words: [
            {
              end_timestamp: { relative: 4.2 },
              start_timestamp: { relative: 3.1 },
              text: "I can take the follow-up.",
            },
          ],
        },
      ],
      { botName: "Yed — Business Teammate" }
    );

    assert.equal(lines.length, 1);
    assert.equal(lines.at(0)?.speaker, "Yed — Business Teammate");
    assert.equal(lines.at(0)?.participantId, RECALL_BOT_PARTICIPANT_ID);
    assert.equal(lines.at(0)?.text, "I can take the follow-up.");
  });
});

describe("resolveTranscriptSpeaker", () => {
  it("keeps a non-empty participant name", () => {
    assert.equal(
      resolveTranscriptSpeaker(
        { id: RECALL_BOT_PARTICIPANT_ID, name: "Ama" },
        "Yed — Business Teammate"
      ),
      "Ama"
    );
  });

  it("uses the meeting bot name when Recall returns a null bot name", () => {
    assert.equal(
      resolveTranscriptSpeaker(
        { id: RECALL_BOT_PARTICIPANT_ID, name: null },
        "Yed — Business Teammate"
      ),
      "Yed — Business Teammate"
    );
    assert.equal(
      resolveTranscriptSpeaker(
        { id: "2147483647", name: "  " },
        "Custom agent"
      ),
      "Custom agent"
    );
  });

  it("falls back to the default agent name when the bot name is missing", () => {
    assert.equal(
      resolveTranscriptSpeaker({ id: RECALL_BOT_PARTICIPANT_ID, name: null }),
      "Yed — Business Teammate"
    );
  });

  it("uses Participant when a human speaker has no name", () => {
    assert.equal(
      resolveTranscriptSpeaker({ id: 7, name: null }),
      "Participant"
    );
    assert.equal(resolveTranscriptSpeaker(null, "Yed"), "Participant");
  });
});

describe("shouldReplaceStoredTranscript", () => {
  it("replaces an empty or shorter stored transcript", () => {
    const incoming = [{ text: "Hello everyone, thanks for joining." }];
    assert.equal(shouldReplaceStoredTranscript([], incoming), true);
    assert.equal(shouldReplaceStoredTranscript(null, incoming), true);
    assert.equal(
      shouldReplaceStoredTranscript([{ text: "Hi" }], incoming),
      true
    );
  });

  it("keeps a stored transcript that already has more text", () => {
    assert.equal(
      shouldReplaceStoredTranscript(
        [{ text: "Hello everyone, thanks for joining the call today." }],
        [{ text: "Hello everyone" }]
      ),
      false
    );
    assert.equal(shouldReplaceStoredTranscript([{ text: "Hi" }], []), false);
  });
});

describe("formatted meeting downloads", () => {
  it("writes speaker names and timestamps as plain text", () => {
    assert.equal(
      formatMeetingTranscriptText([
        { speaker: "Ama", startSeconds: 8, text: "Welcome." },
        { speaker: "Yed", startSeconds: 12, text: "Thanks, Ama." },
      ]),
      "[00:08] Ama: Welcome.\n[00:12] Yed: Thanks, Ama.\n"
    );
  });

  it("formats a Recall speaker timeline without dumping JSON", () => {
    assert.equal(
      formatSpeakerTimelineText([
        {
          end_timestamp: { relative: 8 },
          participant: { id: 1, name: "Alex" },
          start_timestamp: { relative: 2.5 },
        },
      ]),
      "Speaker timeline\n\n00:02–00:08  Alex\n"
    );
  });

  it("reads stored transcript rows and ignores null JSON", () => {
    assert.deepEqual(storedTranscriptLines(null), []);
    assert.equal(
      storedTranscriptLines([
        { id: "t1", speaker: "Ama", startSeconds: 1, text: "Hi" },
      ]).at(0)?.text,
      "Hi"
    );
  });
});
