import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { looksLikeSvg, rasterizeSvg } from "@/lib/documents/rasterize";

const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20" viewBox="0 0 40 20"><rect width="40" height="20" fill="#1e3a5f"/></svg>';

describe("rasterizeSvg", () => {
  it("turns an SVG into a PNG at the requested width", () => {
    const png = rasterizeSvg(new TextEncoder().encode(SVG), 200);
    assert.equal(Buffer.from(png.subarray(1, 4)).toString(), "PNG");
    const width = new DataView(png.buffer, png.byteOffset).getUint32(16);
    assert.equal(width, 200);
  });
});

describe("looksLikeSvg", () => {
  it("recognises an SVG, and not a PNG", () => {
    assert.equal(looksLikeSvg(new TextEncoder().encode(SVG)), true);
    assert.equal(looksLikeSvg(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), false);
  });
});
