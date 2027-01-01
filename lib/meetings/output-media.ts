import { PublicError } from "@/lib/public-error";

// Helpers for Recall automatic_video_output and output_media camera/screenshare.
// Pure so create-bot payloads and in-meeting tools share the same validation.

const JPEG_MAX_B64 = 1_835_008;
const JPEG_PREFIX = "/9j/";

export type WebpageOutput = {
  config: { url: string };
  kind: "webpage";
};

export type JpegVideoOutput = {
  b64_data: string;
  kind: "jpeg";
};

export function validHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

export function webpageOutput(url: string): WebpageOutput {
  const trimmed = url.trim();
  if (!validHttpsUrl(trimmed)) {
    throw new PublicError("Share a public HTTPS webpage URL.");
  }
  return { config: { url: trimmed }, kind: "webpage" };
}

export function jpegVideoOutput(b64Data: string): JpegVideoOutput {
  const trimmed = b64Data.trim().replace(/\s+/g, "");
  if (!trimmed.startsWith(JPEG_PREFIX)) {
    throw new PublicError("Camera image must be a JPEG encoded as Base64.");
  }
  if (trimmed.length > JPEG_MAX_B64) {
    throw new PublicError(
      "Camera image is larger than Recall's 1.3MB JPEG limit."
    );
  }
  return { b64_data: trimmed, kind: "jpeg" };
}

export function automaticVideoOutput(b64Data: string): {
  in_call_not_recording: JpegVideoOutput;
  in_call_recording: JpegVideoOutput;
} {
  const image = jpegVideoOutput(b64Data);
  return {
    in_call_not_recording: image,
    in_call_recording: image,
  };
}

export function stopOutputMediaBody(
  target: "camera" | "screenshare" | "all"
): Record<string, boolean> {
  if (target === "all") {
    return {};
  }
  if (target === "camera") {
    return { camera: true };
  }
  return { screenshare: true };
}
