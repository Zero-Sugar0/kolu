import "server-only";

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { createClient } from "redis";

import { isProductionEnvironment } from "@/lib/constants";
import { YedError } from "@/lib/errors";

// Generic request limiter. Auth, contact, and a later bot-protection pass all
// share this module. Redis is preferred; when it is missing the process keeps
// an in-memory counter so local runs still have a cap.

export type RateLimitWindow = `${number} ${"ms" | "s" | "m" | "h" | "d"}`;

export type RateLimitResult = {
  limit: number;
  remaining: number;
  reset: number;
  success: boolean;
};

export type RateLimitInput = {
  identifier: string;
  limit: number;
  prefix: string;
  window: RateLimitWindow;
};

type RedisEval = {
  eval: (
    script: string,
    keys: string[],
    args: (string | number)[]
  ) => Promise<unknown>;
  evalsha: (
    sha: string,
    keys: string[],
    args: (string | number)[]
  ) => Promise<unknown>;
  get: (key: string) => Promise<unknown>;
  set: (
    key: string,
    value: unknown,
    opts?: { ex?: number; px?: number }
  ) => Promise<unknown>;
};

const WINDOW_MS: Record<string, number> = {
  d: 86_400_000,
  h: 3_600_000,
  m: 60_000,
  ms: 1,
  s: 1000,
};

export function windowToMs(window: RateLimitWindow): number {
  const [amount, unit] = window.split(" ") as [string, string];
  return Number(amount) * (WINDOW_MS[unit] ?? 0);
}

type MemoryBucket = { count: number; reset: number };

const memoryBuckets = new Map<string, MemoryBucket>();

export function resetMemoryRateLimit(): void {
  memoryBuckets.clear();
}

export async function closeRateLimitClients(): Promise<void> {
  if (nodeClient?.isOpen) {
    await nodeClient.quit();
  }
  nodeClient = null;
}

function memoryLimit(input: RateLimitInput): RateLimitResult {
  const now = Date.now();
  const key = `${input.prefix}:${input.identifier}`;
  const windowMs = windowToMs(input.window);
  const current = memoryBuckets.get(key);
  if (!current || current.reset <= now) {
    const reset = now + windowMs;
    memoryBuckets.set(key, { count: 1, reset });
    return {
      limit: input.limit,
      remaining: Math.max(0, input.limit - 1),
      reset,
      success: true,
    };
  }
  current.count += 1;
  const success = current.count <= input.limit;
  return {
    limit: input.limit,
    remaining: Math.max(0, input.limit - current.count),
    reset: current.reset,
    success,
  };
}

let nodeClient: ReturnType<typeof createClient> | null = null;

function getNodeRedis() {
  if (!nodeClient && process.env.REDIS_URL) {
    nodeClient = createClient({ url: process.env.REDIS_URL });
    nodeClient.on("error", () => undefined);
    nodeClient.connect().catch(() => {
      nodeClient = null;
    });
  }
  return nodeClient;
}

function restRedis(): Redis | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL ?? "";
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN ?? "";
  if (url && token) {
    return new Redis({ token, url });
  }
  return null;
}

function nodeRedisAdapter(): RedisEval | null {
  const client = getNodeRedis();
  if (!client) {
    return null;
  }
  return {
    eval(script, keys, args) {
      return client.eval(script, {
        arguments: args.map(String),
        keys,
      });
    },
    evalsha(sha, keys, args) {
      return client.evalSha(sha, {
        arguments: args.map(String),
        keys,
      });
    },
    get(key) {
      return client.get(key);
    },
    set(key, value, opts) {
      if (opts?.px) {
        return client.set(key, String(value), { PX: opts.px });
      }
      if (opts?.ex) {
        return client.set(key, String(value), { EX: opts.ex });
      }
      return client.set(key, String(value));
    },
  };
}

function upstashCompatibleRedis(): Redis | RedisEval | null {
  return restRedis() ?? nodeRedisAdapter();
}

const limiters = new Map<string, Ratelimit>();

function limiterFor(
  input: RateLimitInput,
  redis: Redis | RedisEval
): Ratelimit {
  const cacheKey = `${input.prefix}:${input.limit}:${input.window}`;
  const cached = limiters.get(cacheKey);
  if (cached) {
    return cached;
  }
  const created = new Ratelimit({
    limiter: Ratelimit.slidingWindow(input.limit, input.window),
    prefix: input.prefix,
    redis: redis as Redis,
  });
  limiters.set(cacheKey, created);
  return created;
}

export async function rateLimit(
  input: RateLimitInput
): Promise<RateLimitResult> {
  const identifier = input.identifier.trim() || "unknown";
  const redis = upstashCompatibleRedis();
  if (!redis) {
    return memoryLimit({ ...input, identifier });
  }
  try {
    const node = getNodeRedis();
    if (node && !node.isReady) {
      return memoryLimit({ ...input, identifier });
    }
    const result = await Promise.race([
      limiterFor(input, redis).limit(identifier),
      new Promise<never>((_, reject) => {
        const timer = setTimeout(
          () => reject(new Error("rate limit timed out")),
          1500
        );
        timer.unref?.();
      }),
    ]);
    return {
      limit: result.limit,
      remaining: result.remaining,
      reset: result.reset,
      success: result.success,
    };
  } catch (error) {
    console.warn("[ratelimit] Redis check failed; using memory", error);
    return memoryLimit({ ...input, identifier });
  }
}

export function enforceRateLimit(
  input: RateLimitInput
): Promise<RateLimitResult> {
  return rateLimit(input);
}

const IP_CHAT_TTL_SECONDS = 60 * 60;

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

  const result = await rateLimit({
    identifier: ip,
    limit: maxMessages,
    prefix: "ip-rate-limit",
    window: `${IP_CHAT_TTL_SECONDS} s`,
  });
  if (!result.success) {
    throw new YedError("rate_limit:chat");
  }
}

const CLEANUP_STAMP_KEY = "yed:guest-cleanup:day";

export function rateLimitRedisConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL ||
      process.env.KV_REST_API_URL ||
      process.env.REDIS_URL
  );
}

export async function readCleanupDayStamp(): Promise<string | null> {
  try {
    const rest = restRedis();
    if (rest) {
      const value = await rest.get<string>(CLEANUP_STAMP_KEY);
      return value ?? null;
    }
    const node = getNodeRedis();
    if (!node) {
      return null;
    }
    if (!node.isReady) {
      return null;
    }
    return await node.get(CLEANUP_STAMP_KEY);
  } catch {
    return null;
  }
}

export async function writeCleanupDayStamp(day: string): Promise<void> {
  try {
    const rest = restRedis();
    if (rest) {
      await rest.set(CLEANUP_STAMP_KEY, day, { ex: 60 * 60 * 48 });
      return;
    }
    const node = getNodeRedis();
    if (!node?.isReady) {
      return;
    }
    await node.set(CLEANUP_STAMP_KEY, day, { EX: 60 * 60 * 48 });
  } catch {
    // The hourly tick still has the UTC-hour gate.
  }
}
