import { createClient } from "redis";

import { isProductionEnvironment } from "@/lib/constants";
import { YedError } from "@/lib/errors";

const TTL_SECONDS = 60 * 60;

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

// Caps the messages one IP address can send per hour. The cap is the same
// allowance the account type gets, so a shared network is no more generous
// than one account, and an IP cannot be used to get around per-account limits.
export async function checkIpRateLimit(
  ip: string | undefined,
  maxMessages: number
) {
  if (!isProductionEnvironment || !ip) {
    return;
  }

  const redis = getClient();
  if (!redis?.isReady) {
    return;
  }

  try {
    const key = `ip-rate-limit:${ip}`;
    const [count] = await redis
      .multi()
      .incr(key)
      .expire(key, TTL_SECONDS, "NX")
      .exec();

    if (typeof count === "number" && count > maxMessages) {
      throw new YedError("rate_limit:chat");
    }
  } catch (error) {
    if (error instanceof YedError) {
      throw error;
    }
  }
}
