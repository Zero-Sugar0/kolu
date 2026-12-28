import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatMeetingTranscriptText,
  formatSpeakerTimelineText,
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
