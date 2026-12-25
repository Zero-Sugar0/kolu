// Connected call time, as a whole number of minutes. A short connection still
// counts as one minute. Zero means the call never connected, so it is not billed.

export function voiceSeconds(value: unknown): number {
  const duration = Number(value);
  if (!Number.isFinite(duration) || duration <= 0) {
    return 0;
  }
  return Math.min(Math.round(duration), 24 * 60 * 60);
}

export function voiceMinutes(durationSeconds: number): number {
  if (!(durationSeconds > 0)) {
    return 0;
  }
  return Math.ceil(durationSeconds / 60);
}

// Connected seconds for a call, from Twilio's total duration. Twilio's total includes time
// the caller spent on hold, so the time before the media stream opened is taken off. A call
// the bridge never connected (no claim) is not billed at all, even if Twilio counted its wait.
export function connectedSeconds(input: {
  claimedAt: Date | null;
  startedAt: Date;
  twilioSeconds: unknown;
}): number {
  if (!input.claimedAt) {
    return 0;
  }
  const total = voiceSeconds(input.twilioSeconds);
  const beforeConnect = Math.max(
    0,
    Math.round((input.claimedAt.getTime() - input.startedAt.getTime()) / 1000)
  );
  return Math.max(0, total - beforeConnect);
}
