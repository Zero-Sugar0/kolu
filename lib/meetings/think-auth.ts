import { createHmac, timingSafeEqual } from "node:crypto";
import { getAuthSecret } from "@/lib/auth/secret";

// The meeting voice agent calls our think endpoint with a token that only this
// server can make. The token is bound to one meeting, so a leaked token cannot
// be used for another meeting.
function secretKey(): string {
  const key = getAuthSecret();
  if (!key) {
    throw new Error("AUTH_SECRET is required for meeting reasoning.");
  }
  return key;
}

export function meetingThinkToken(meetingId: string, key = secretKey()) {
  return createHmac("sha256", key)
    .update(`meeting-think:${meetingId}`)
    .digest("base64url");
}

export function verifyMeetingThinkToken(
  meetingId: string,
  authorization: string | null,
  key = secretKey()
): boolean {
  const prefix = "Bearer ";
  if (!authorization?.startsWith(prefix)) {
    return false;
  }
  const given = Buffer.from(authorization.slice(prefix.length));
  const expected = Buffer.from(meetingThinkToken(meetingId, key));
  return given.length === expected.length && timingSafeEqual(given, expected);
}
