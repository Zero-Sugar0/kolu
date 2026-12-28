// Parse and throttle Recall video_separate_png.data screenshare frames.
// Webcam frames are ignored. Only the latest screenshare is kept.

export const SCREENSHARE_MIN_INTERVAL_MS = 5000;
export const SCREENSHARE_MAX_BYTES = 1_500_000;

export type ScreenshareFrameInput = {
  buffer: string;
  participantId: number | null;
  participantName: string | null;
  relativeSeconds: number | null;
  type: string;
};

export type ParsedPngFrame = ScreenshareFrameInput & {
  bytes: Buffer;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

export function parseVideoSeparatePngEvent(
  payload: unknown
): ScreenshareFrameInput | null {
  const root = asRecord(payload);
  if (root?.event !== "video_separate_png.data") {
    return null;
  }
  const data = asRecord(root.data);
  const inner = asRecord(data?.data);
  if (!inner || typeof inner.buffer !== "string" || !inner.buffer) {
    return null;
  }
  const participant = asRecord(inner.participant);
  const timestamp = asRecord(inner.timestamp);
  const relative =
    typeof timestamp?.relative === "number" ? timestamp.relative : null;
  const participantId =
    typeof participant?.id === "number" ? participant.id : null;
  const participantName =
    typeof participant?.name === "string" ? participant.name : null;
  return {
    buffer: inner.buffer,
    participantId,
    participantName,
    relativeSeconds: relative,
    type: typeof inner.type === "string" ? inner.type : "",
  };
}

export function decodeScreensharePng(
  frame: ScreenshareFrameInput
): ParsedPngFrame | null {
  if (frame.type !== "screenshare") {
    return null;
  }
  let bytes: Buffer;
  try {
    bytes = Buffer.from(frame.buffer, "base64");
  } catch {
    return null;
  }
  if (bytes.length < 8 || bytes.length > SCREENSHARE_MAX_BYTES) {
    return null;
  }
  // PNG magic bytes.
  if (
    bytes.at(0) !== 0x89 ||
    bytes.at(1) !== 0x50 ||
    bytes.at(2) !== 0x4e ||
    bytes.at(3) !== 0x47
  ) {
    return null;
  }
  return { ...frame, bytes };
}

export function shouldStoreScreenshareFrame(input: {
  lastCapturedAt: string | null | undefined;
  now?: Date;
  minIntervalMs?: number;
}): boolean {
  if (!input.lastCapturedAt) {
    return true;
  }
  const previous = new Date(input.lastCapturedAt).getTime();
  if (!Number.isFinite(previous)) {
    return true;
  }
  const now = (input.now ?? new Date()).getTime();
  const minInterval = input.minIntervalMs ?? SCREENSHARE_MIN_INTERVAL_MS;
  return now - previous >= minInterval;
}

export function screenshareBlobPath(userId: string, meetingId: string): string {
  return `meetings/${userId}/${meetingId}/screenshare.png`;
}
