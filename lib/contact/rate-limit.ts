import { rateLimit } from "@/lib/ratelimit";

const MAX_PER_HOUR = 5;

// Caps contact-form posts from one IP. When Redis is missing, the shared
// helper falls back to an in-memory counter.
export async function allowContactSubmission(
  ip: string | undefined
): Promise<boolean> {
  if (!ip) {
    return true;
  }
  const result = await rateLimit({
    identifier: ip,
    limit: MAX_PER_HOUR,
    prefix: "contact-rate-limit",
    window: "1 h",
  });
  return result.success;
}
