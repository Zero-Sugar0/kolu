// Shared QStash origins. The primary origin is the Vercel (or single-host)
// production address. The worker origin is optional: when QSTASH_WORKER_BASE_URL
// is set, pure QStash HTTP work and Upstash Workflow missions run there.

const LOCAL_HOST = /^(localhost|127\.0\.0\.1)$/i;

export const QSTASH_WORKER_PATHS = [
  "/api/agent/autopilot",
  "/api/agent/callback",
  "/api/agent/daily-check",
  "/api/agent/followup",
  "/api/forge/poll",
  "/api/missions/watchdog",
  "/api/voice/numbers/billing",
  "/api/webhooks/recall/worker",
  "/api/workflows/missions",
] as const;

export const QSTASH_PRIMARY_PATHS = [
  "/api/agent/event",
  "/api/agent/recipes",
] as const;

export type QstashWorkerPath = (typeof QSTASH_WORKER_PATHS)[number];
export type QstashPrimaryPath = (typeof QSTASH_PRIMARY_PATHS)[number];

// Accepts a public https origin. Trailing slashes and paths are dropped.
// Localhost is refused so a schedule cannot point at a developer machine.
export function normalizeHttpsOrigin(
  value: string | undefined | null
): string | null {
  const trimmed = value?.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" || LOCAL_HOST.test(url.hostname)) {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

// PUBLIC_API_BASE_URL, then the Vercel production host. Same rules as the
// existing daily-check origin helper.
export function productionOrigin(): string | null {
  const configured =
    process.env.PUBLIC_API_BASE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined);
  return normalizeHttpsOrigin(configured);
}

// The Railway (or other worker) origin when QSTASH_WORKER_BASE_URL is a valid
// public https address. Empty, missing, or unsafe values are treated as unset.
export function configuredQstashWorkerOrigin(): string | null {
  return normalizeHttpsOrigin(process.env.QSTASH_WORKER_BASE_URL);
}

// Worker origin when the split is on; otherwise the primary production origin.
export function qstashCallbackOrigin(): string | null {
  return configuredQstashWorkerOrigin() ?? productionOrigin();
}

export function qstashWorkerUrl(path: QstashWorkerPath): string | null {
  const origin = qstashCallbackOrigin();
  return origin ? `${origin}${path}` : null;
}

export function qstashPrimaryUrl(path: QstashPrimaryPath): string | null {
  const origin = productionOrigin();
  return origin ? `${origin}${path}` : null;
}

export function destinationPath(destination: string): string | null {
  try {
    const pathname = new URL(destination).pathname.replace(/\/$/, "");
    return pathname || "/";
  } catch {
    return null;
  }
}
