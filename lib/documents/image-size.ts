// The pixel size of a PNG or JPEG, read from its header. Pure, so it is tested. Word needs the
// size to place an image; the PDF engine reads it from the file itself.

export type ImageKind = "png" | "jpeg";

export function imageSize(
  bytes: Uint8Array,
  kind: ImageKind
): { width: number; height: number } | null {
  if (kind === "png") {
    if (bytes.length < 24) {
      return null;
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return { height: view.getUint32(20), width: view.getUint32(16) };
  }
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      return null;
    }
    const marker = bytes[offset + 1];
    const length = (bytes[offset + 2] << 8) | bytes[offset + 3];
    // Start-of-frame markers carry the height and width.
    if (
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc
    ) {
      return {
        height: (bytes[offset + 5] << 8) | bytes[offset + 6],
        width: (bytes[offset + 7] << 8) | bytes[offset + 8],
      };
    }
    offset += 2 + length;
  }
  return null;
}
