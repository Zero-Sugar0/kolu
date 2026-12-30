// Reconstruct the public URL QStash signed. Behind Railway (and other reverse
// proxies) Next.js sees request.url as http(s)://localhost:PORT/..., while the
// JWT `sub` claim is the public destination.

import {
  configuredQstashWorkerOrigin,
  normalizeHttpsOrigin,
  productionOrigin,
  QSTASH_PRIMARY_PATHS,
  QSTASH_WORKER_PATHS,
} from "./origin";

const LOCAL_HOSTNAMES = new Set([
  "localhost",
  "127.0.0.1",
  "[::1]",
  "::1",
  "0.0.0.0",
]);

const PRIMARY_PATH_SET = new Set<string>(QSTASH_PRIMARY_PATHS);
const WORKER_PATH_SET = new Set<string>(QSTASH_WORKER_PATHS);

function firstHeaderValue(value: string | null): string | null {
  const first = value?.split(",").at(0)?.trim();
  return first ? first : null;
}

function hostnameOf(host: string): string {
  const trimmed = host.trim().toLowerCase();
  if (trimmed.startsWith("[")) {
    const end = trimmed.indexOf("]");
    return end === -1 ? trimmed : trimmed.slice(0, end + 1);
  }
  const colon = trimmed.indexOf(":");
  return colon === -1 ? trimmed : trimmed.slice(0, colon);
}

export function isLocalHostname(host: string): boolean {
  return LOCAL_HOSTNAMES.has(hostnameOf(host));
}

function forwardedPublicOrigin(request: Request): string | null {
  const host = firstHeaderValue(request.headers.get("x-forwarded-host"));
  if (!host || isLocalHostname(host)) {
    return null;
  }
  const protoHeader = firstHeaderValue(
    request.headers.get("x-forwarded-proto")
  );
  const proto =
    protoHeader === "http" || protoHeader === "https" ? protoHeader : "https";
  return `${proto}://${host}`;
}

export function railwayPublicOrigin(): string | null {
  const domain = process.env.RAILWAY_PUBLIC_DOMAIN?.trim();
  if (!domain) {
    return null;
  }
  const withProtocol =
    domain.startsWith("http://") || domain.startsWith("https://")
      ? domain
      : `https://${domain}`;
  return normalizeHttpsOrigin(withProtocol);
}

function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname || "/";
}

// Origin QStash published to for this path. Worker routes use the Railway
// origin when the split is on; event and recipe ticks stay on the primary host.
export function configuredQstashVerifyOrigin(pathname: string): string | null {
  const path = normalizePathname(pathname);
  if (PRIMARY_PATH_SET.has(path)) {
    return productionOrigin() ?? railwayPublicOrigin();
  }
  if (WORKER_PATH_SET.has(path)) {
    return (
      configuredQstashWorkerOrigin() ??
      railwayPublicOrigin() ??
      productionOrigin()
    );
  }
  return (
    configuredQstashWorkerOrigin() ??
    railwayPublicOrigin() ??
    productionOrigin()
  );
}

function requestPathAndSearch(
  request: Request,
  pathname?: string
): { path: string; search: string } | null {
  try {
    const url = new URL(request.url);
    return {
      path: pathname ?? url.pathname,
      search: url.search,
    };
  } catch {
    return null;
  }
}

// Public URL whose `sub` claim QStash signed. Prefers the forwarded public
// host, then the configured worker/primary origin, then request.url.
export function resolveQStashVerifyUrl(
  request: Request,
  pathname?: string
): string {
  const parts = requestPathAndSearch(request, pathname);
  if (!parts) {
    return request.url;
  }

  const origin =
    forwardedPublicOrigin(request) ?? configuredQstashVerifyOrigin(parts.path);
  if (!origin) {
    if (!pathname) {
      return request.url;
    }
    try {
      const url = new URL(request.url);
      url.pathname = pathname;
      return url.toString();
    } catch {
      return request.url;
    }
  }

  return `${origin}${parts.path}${parts.search}`;
}

// Static base URL for Upstash Workflow `serve`. Step callbacks must leave
// through the same public origin QStash used to start the run.
export function resolveQStashServeBaseUrl(): string | null {
  return (
    configuredQstashWorkerOrigin() ??
    railwayPublicOrigin() ??
    productionOrigin()
  );
}
