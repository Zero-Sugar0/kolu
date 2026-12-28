import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  decodeScreensharePng,
  parseVideoSeparatePngEvent,
  shouldStoreScreenshareFrame,
} from "./screenshare";

const PNG_1X1 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

describe("screenshare frames", () => {
  it("parses a video_separate_png.data payload", () => {
    const frame = parseVideoSeparatePngEvent({
      data: {
        data: {
          buffer: PNG_1X1,
          participant: { id: 7, name: "Ada" },
          timestamp: { relative: 12.5 },
          type: "screenshare",
        },
      },
      event: "video_separate_png.data",
    });
    assert.ok(frame);
    assert.equal(frame.type, "screenshare");
    assert.equal(frame.participantName, "Ada");
    assert.equal(frame.relativeSeconds, 12.5);
  });

  it("keeps screenshare frames and ignores webcam frames", () => {
    const screenshare = decodeScreensharePng({
      buffer: PNG_1X1,
      participantId: 1,
      participantName: "Ada",
      relativeSeconds: 1,
      type: "screenshare",
    });
    assert.ok(screenshare);
    assert.equal(
      decodeScreensharePng({
        buffer: PNG_1X1,
        participantId: 1,
        participantName: "Ada",
        relativeSeconds: 1,
        type: "webcam",
      }),
      null
    );
  });

  it("throttles stored frames to the minimum interval", () => {
    const now = new Date("2026-12-28T12:00:10.000Z");
    assert.equal(
      shouldStoreScreenshareFrame({ lastCapturedAt: null, now }),
      true
    );
    assert.equal(
      shouldStoreScreenshareFrame({
        lastCapturedAt: "2026-12-28T12:00:08.000Z",
        now,
      }),
      false
    );
    assert.equal(
      shouldStoreScreenshareFrame({
        lastCapturedAt: "2026-12-28T12:00:04.000Z",
        now,
      }),
      true
    );
  });
});
