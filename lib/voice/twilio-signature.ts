// Checks X-Twilio-Signature as Twilio defines it: HMAC-SHA1 over the full URL
// plus the sorted form parameters, keyed with the account's auth token. Pure.
import { createHmac, timingSafeEqual } from "node:crypto";

export function isValidTwilioSignature(
  authToken: string,
  url: string,
  params: Record<string, string>,
  header: string
): boolean {
  const data = Object.keys(params)
    .sort()
    .reduce((acc, key) => acc + key + (params[key] ?? ""), url);
  const expected = createHmac("sha1", authToken)
    .update(Buffer.from(data, "utf-8"))
    .digest("base64");
  const a = Buffer.from(expected);
  const b = Buffer.from(header);
  return a.length === b.length && timingSafeEqual(a, b);
}
