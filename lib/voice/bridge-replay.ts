import { createClient } from "redis";
import { MAX_SKEW_MS } from "@/lib/voice/bridge-auth";

// A signed request is accepted only within MAX_SKEW_MS of its timestamp. Keep
// each signature seen for twice that, so it cannot be used again while it is
// still valid.
export const REPLAY_TTL_MS = 2 * MAX_SKEW_MS;

export type ReplayStore = {
  // Stores the key only if it is not already there. Resolves true when the key
  // was new, false when it was already seen.
  setIfAbsent: (key: string, ttlMs: number) => Promise<boolean>;
};

// Used when Redis is not configured or not ready. It works per server instance
// only, so it is a fallback, not a full guarantee on serverless hosting.
export function createMemoryReplayStore(
  now: () => number = Date.now
): ReplayStore {
  const seen = new Map<string, number>();
  return {
    setIfAbsent(key, ttlMs) {
      const t = now();
      for (const [stored, expires] of seen) {
        if (expires <= t) {
          seen.delete(stored);
        }
      }
      if ((seen.get(key) ?? 0) > t) {
        return Promise.resolve(false);
      }
      seen.set(key, t + ttlMs);
      return Promise.resolve(true);
    },
  };
}

let client: ReturnType<typeof createClient> | null = null;

function getRedis() {
  if (!client && process.env.REDIS_URL) {
    client = createClient({ url: process.env.REDIS_URL });
    client.on("error", () => undefined);
    client.connect().catch(() => {
      client = null;
    });
  }
  return client;
}

export async function closeBridgeReplayClient(): Promise<void> {
  const redis = client;
  client = null;
  if (!redis?.isOpen) {
    return;
  }
  await redis.quit();
}

const memory = createMemoryReplayStore();

const defaultStore: ReplayStore = {
  setIfAbsent(key, ttlMs) {
    const redis = getRedis();
    if (redis?.isReady) {
      return redis
        .set(key, "1", { NX: true, PX: ttlMs })
        .then((reply) => reply === "OK");
    }
    return memory.setIfAbsent(key, ttlMs);
  },
};

// Returns a check that is true the first time a signature is seen and false
// after that. Call it only after the signature itself has been verified, so
// nobody without the secret can fill the store.
//
// If the store fails, the request is allowed and a warning is logged. A Redis
// blip must not drop a live call. Replay is still limited by the signature's
// five-minute window and by TLS.
export function createBridgeReplayGuard(
  store: ReplayStore
): (signature: string) => Promise<boolean> {
  return async (signature) => {
    try {
      return await store.setIfAbsent(
        `voice-bridge-sig:${signature}`,
        REPLAY_TTL_MS
      );
    } catch (error) {
      console.warn("[voice bridge] replay check unavailable", error);
      return true;
    }
  };
}

export const claimBridgeSignature = createBridgeReplayGuard(defaultStore);
