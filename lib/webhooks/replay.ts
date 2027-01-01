import { createClient } from "redis";

// Deduplicates a verified webhook delivery. Call this only after the signature
// is valid, so an unsigned request cannot fill the store. A provider retry of a
// delivery that already succeeded is acknowledged without running the handler
// again. A retry of a failed delivery is allowed, because the id is stored only
// after the handler succeeds.

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;

export type ReplayStore = {
  has: (key: string) => Promise<boolean>;
  set: (key: string, ttlMs: number) => Promise<void>;
};

export function createMemoryReplayStore(
  now: () => number = Date.now
): ReplayStore {
  const seen = new Map<string, number>();
  const sweep = (t: number) => {
    for (const [stored, expires] of seen) {
      if (expires <= t) {
        seen.delete(stored);
      }
    }
  };
  return {
    has(key) {
      const t = now();
      sweep(t);
      return Promise.resolve((seen.get(key) ?? 0) > t);
    },
    set(key, ttlMs) {
      seen.set(key, now() + ttlMs);
      return Promise.resolve();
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

export async function closeWebhookReplayClient(): Promise<void> {
  const redis = client;
  client = null;
  if (!redis?.isOpen) {
    return;
  }
  await redis.quit();
}

const memory = createMemoryReplayStore();

const defaultStore: ReplayStore = {
  async has(key) {
    const redis = getRedis();
    if (redis?.isReady) {
      return (await redis.exists(key)) === 1;
    }
    return memory.has(key);
  },
  async set(key, ttlMs) {
    const redis = getRedis();
    if (redis?.isReady) {
      await redis.set(key, "1", { PX: ttlMs });
      return;
    }
    await memory.set(key, ttlMs);
  },
};

export function webhookReplayKey(provider: string, id: string): string {
  return `webhook-replay:${provider}:${id}`;
}

export async function webhookAlreadyProcessed(
  provider: string,
  id: string,
  store: ReplayStore = defaultStore
): Promise<boolean> {
  if (!id) {
    return false;
  }
  try {
    return await store.has(webhookReplayKey(provider, id));
  } catch (error) {
    console.warn("[webhook] replay check unavailable", error);
    return false;
  }
}

export async function rememberWebhookDelivery(
  provider: string,
  id: string,
  ttlMs: number = DEFAULT_TTL_MS,
  store: ReplayStore = defaultStore
): Promise<void> {
  if (!id) {
    return;
  }
  try {
    await store.set(webhookReplayKey(provider, id), ttlMs);
  } catch (error) {
    console.warn("[webhook] could not record delivery", error);
  }
}

export function qstashJwtId(signature: string): string | null {
  const payload = signature.split(".").at(1);
  if (!payload) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    );
    if (
      parsed &&
      typeof parsed === "object" &&
      "jti" in parsed &&
      typeof parsed.jti === "string" &&
      parsed.jti
    ) {
      return parsed.jti;
    }
  } catch {
    return null;
  }
  return null;
}
