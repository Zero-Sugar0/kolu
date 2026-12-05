// Checks that a request from the voice bridge is signed with the shared secret.
// The signature is HMAC-SHA256 over "<timestamp>.<body>", in hex. Requests older
// than five minutes are refused, so a captured request cannot be replayed.
import { createHmac, timingSafeEqual } from "node:crypto";

export const MAX_SKEW_MS = 5 * 60 * 1000;

export function signBridgeRequest(
  secret: string,
  body: string,
  timestamp: string
): string {
  return createHmac("sha256", secret)
    .update(`${timestamp}.${body}`)
    .digest("hex");
}

export function verifyBridgeRequest({
  body,
  now,
  secret,
  signature,
  timestamp,
}: {
  body: string;
  now: number;
  secret: string;
  signature: string | null;
  timestamp: string | null;
}): boolean {
  if (!(signature && timestamp && secret)) {
    return false;
  }
  const sent = Number(timestamp);
  if (!Number.isFinite(sent) || Math.abs(now - sent) > MAX_SKEW_MS) {
    return false;
  }
  const expected = Buffer.from(signBridgeRequest(secret, body, timestamp));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
