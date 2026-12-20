import { Resvg } from "@resvg/resvg-js";

// Turns an SVG image into a PNG, for the places that cannot take SVG (PDF and spreadsheets), and
// as the fallback Word needs next to an SVG. The image is drawn at a fixed width; scripts and
// external references in an SVG are never run.

export const RASTER_WIDTH = 512;

export function rasterizeSvg(
  svg: Uint8Array,
  width = RASTER_WIDTH
): Uint8Array {
  const image = new Resvg(Buffer.from(svg), {
    fitTo: { mode: "width", value: width },
  });
  return new Uint8Array(image.render().asPng());
}

// Whether bytes hold an SVG image: an XML or SVG document, not a binary format.
export function looksLikeSvg(bytes: Uint8Array): boolean {
  const head = Buffer.from(bytes.subarray(0, 512)).toString("utf8").trimStart();
  return (
    head.startsWith("<svg") ||
    head.startsWith("<?xml") ||
    head.startsWith("<!DOCTYPE svg")
  );
}
