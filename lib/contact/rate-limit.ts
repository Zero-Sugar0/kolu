import { createClient } from "redis";

const TTL_SECONDS = 60 * 60;
const MAX_PER_HOUR = 5;

let client: ReturnType<typeof createClient> | null = null;

function getClient() {
  if (!client && process.env.REDIS_URL) {
    client = createClient({ url: process.env.REDIS_URL });
    client.on("error", () => undefined);
    client.connect().catch(() => {
      client = null;
    });
  }
  return client;
}

// Caps contact-form posts from one IP. When Redis is missing or down, the
// request is allowed so a cache outage does not take the public form offline.
export async function allowContactSubmission(
  ip: string | undefined
): Promise<boolean> {
  if (!ip) {
    return true;
  }

  const redis = getClient();
  if (!redis?.isReady) {
    return true;
  }

  try {
    const key = `contact-rate-limit:${ip}`;
    const [count] = await redis
      .multi()
      .incr(key)
      .expire(key, TTL_SECONDS, "NX")
      .exec();

    if (typeof count === "number" && count > MAX_PER_HOUR) {
      return false;
    }
  } catch {
    return true;
  }

  return true;
}
