// Shared QStash origins. The primary origin is the Vercel (or single-host)
// production address. The worker origin is optional: when QSTASH_WORKER_BASE_URL
// is set, pure QStash HTTP work and Upstash Workflow missions run there.

const LOCAL_HOST = /^(localhost|127\.0\.0\.1)$/i;

export const QSTASH_WORKER_PATHS = [
  "/api/agent/account-purge",
  "/api/agent/autopilot",
  "/api/billing/charges/retry",
  "/api/agent/callback",
  "/api/agent/daily-check",
  "/api/agent/followup",
  "/api/agent/memory-maintain",
  "/api/agent/recipes-tick",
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

function rawWorkerBaseUrl(): string {
  return process.env.QSTASH_WORKER_BASE_URL?.trim() ?? "";
}

function splitHostLooksLikeWorker(): boolean {
  return Boolean(
    process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PUBLIC_DOMAIN
  );
}

// The Railway (or other worker) origin when QSTASH_WORKER_BASE_URL is a valid
// public https address. Empty, missing, or unsafe values are treated as unset.
export function configuredQstashWorkerOrigin(): string | null {
  return normalizeHttpsOrigin(process.env.QSTASH_WORKER_BASE_URL);
}

// Preview and development Vercel deploys must not rewrite production QStash
// schedules. Non-Vercel hosts (Railway, local) may register.
export function canRegisterQstashSchedules(): boolean {
  const vercelEnv = process.env.VERCEL_ENV;
  if (!vercelEnv) {
    return true;
  }
  return vercelEnv === "production";
}

function warnWorkerOrigin(reason: string) {
  console.warn(`[qstash] ${reason}`);
}

// Worker origin when the split is on. A missing or invalid worker URL never
// falls back to the Vercel production origin: that rewrite would pull worker
// ticks off Railway. Single-host deploys set QSTASH_WORKER_BASE_URL to the
// same public origin as PUBLIC_API_BASE_URL, or leave both unset off Vercel.
export function qstashCallbackOrigin(): string | null {
  const raw = rawWorkerBaseUrl();
  const worker = configuredQstashWorkerOrigin();
  if (worker) {
    return worker;
  }
  if (raw) {
    warnWorkerOrigin(
      "QSTASH_WORKER_BASE_URL is set but is not a public https origin. Refusing to fall back to the Vercel production origin."
    );
    return null;
  }
  if (process.env.VERCEL || splitHostLooksLikeWorker()) {
    warnWorkerOrigin(
      "QSTASH_WORKER_BASE_URL is missing. Refusing to point worker QStash schedules at the Vercel production origin."
    );
    return null;
  }
  return productionOrigin();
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
