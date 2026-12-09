// A 4xx other than 408 and 429 means the request itself is wrong, so retrying
// it cannot help. Everything else (no status, 5xx, timeouts, rate limits) may
// succeed on a later attempt.
export function isFatalHttpStatus(status: number | undefined): boolean {
  return (
    status !== undefined &&
    status >= 400 &&
    status < 500 &&
    status !== 408 &&
    status !== 429
  );
}
