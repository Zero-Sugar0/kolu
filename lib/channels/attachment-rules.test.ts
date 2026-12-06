import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  attachmentKind,
  attachmentName,
  isHeicLike,
  isModelImageType,
  isWithinAttachmentLimit,
  MAX_ATTACHMENT_BYTES,
  voiceNote,
} from "@/lib/channels/attachment-rules";

describe("attachmentKind", () => {
  it("reads voice notes from the adapter type or the MIME type", () => {
    assert.equal(attachmentKind({ type: "audio" }), "audio");
    assert.equal(attachmentKind({ mimeType: "audio/x-m4a" }), "audio");
  });

  it("reads images and everything else", () => {
    assert.equal(attachmentKind({ mimeType: "image/heic" }), "image");
    assert.equal(attachmentKind({ type: "image" }), "image");
    assert.equal(attachmentKind({ mimeType: "application/pdf" }), "file");
  });
});

describe("attachmentName", () => {
  it("keeps the sender's name and trims it", () => {
    assert.equal(attachmentName({ name: "  invoice.pdf " }), "invoice.pdf");
  });

  it("names a nameless voice note clearly", () => {
    assert.equal(attachmentName({ type: "audio" }), "voice message");
  });
});

describe("isWithinAttachmentLimit", () => {
  it("accepts up to the limit and rejects empty or oversized files", () => {
    assert.equal(isWithinAttachmentLimit(MAX_ATTACHMENT_BYTES), true);
    assert.equal(isWithinAttachmentLimit(MAX_ATTACHMENT_BYTES + 1), false);
    assert.equal(isWithinAttachmentLimit(0), false);
  });
});

describe("voiceNote", () => {
  it("carries the transcript to the agent", () => {
    assert.equal(
      voiceNote({ status: "done", text: " book it for 3pm " }),
      "[voice message, transcript: book it for 3pm]"
    );
  });

  it("says plainly when the audio could not be read", () => {
    assert.match(voiceNote({ status: "unavailable" }), /not set up/);
    assert.match(voiceNote({ status: "failed" }), /failed/);
  });
});

describe("HEIC handling", () => {
  it("recognises HEIC and HEIF by type or by extension", () => {
    assert.equal(isHeicLike({ mimeType: "image/heic" }), true);
    assert.equal(isHeicLike({ mimeType: "image/heif-sequence" }), true);
    assert.equal(isHeicLike({ name: "IMG_2927.HEIC" }), true);
    assert.equal(
      isHeicLike({ mimeType: "image/jpeg", name: "photo.jpg" }),
      false
    );
  });

  it("sends the model only formats it accepts", () => {
    assert.equal(isModelImageType("image/jpeg"), true);
    assert.equal(isModelImageType("image/png"), true);
    assert.equal(isModelImageType("image/heic"), false);
  });
});
