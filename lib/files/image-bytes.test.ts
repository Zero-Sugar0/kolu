import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sniffImageType } from "./image-bytes";

describe("sniffImageType", () => {
  it("accepts JPEG and PNG magic bytes", () => {
    assert.equal(
      sniffImageType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])),
      "image/jpeg"
    );
    assert.equal(
      sniffImageType(
        Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
      ),
      "image/png"
    );
  });

  it("rejects other payloads even if a client labels them as images", () => {
    assert.equal(sniffImageType(Uint8Array.from([0x00, 0x00, 0x00])), null);
    assert.equal(sniffImageType(new TextEncoder().encode("<svg></svg>")), null);
  });
});
