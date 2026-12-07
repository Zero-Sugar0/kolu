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
