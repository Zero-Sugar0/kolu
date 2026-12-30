import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  configuredQstashVerifyOrigin,
  isLocalHostname,
  railwayPublicOrigin,
  resolveQStashServeBaseUrl,
  resolveQStashVerifyUrl,
} from "./verify-url";

const ENV_KEYS = [
  "PUBLIC_API_BASE_URL",
  "QSTASH_WORKER_BASE_URL",
  "RAILWAY_PUBLIC_DOMAIN",
  "VERCEL_PROJECT_PRODUCTION_URL",
] as const;

const saved = new Map<string, string | undefined>();

function snapshotEnv() {
  for (const key of ENV_KEYS) {
    saved.set(key, process.env[key]);
  }
}

function restoreEnv() {
  for (const key of ENV_KEYS) {
    const value = saved.get(key);
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

function setEnv(values: Partial<Record<(typeof ENV_KEYS)[number], string>>) {
  for (const key of ENV_KEYS) {
    delete process.env[key];
  }
  for (const [key, value] of Object.entries(values)) {
    process.env[key] = value;
  }
}

function requestFor(url: string, headers?: Record<string, string>): Request {
  return new Request(url, { headers, method: "POST" });
}

snapshotEnv();

describe("isLocalHostname", () => {
  it("treats loopback and bind-all hosts as local", () => {
    assert.equal(isLocalHostname("localhost"), true);
    assert.equal(isLocalHostname("localhost:8080"), true);
    assert.equal(isLocalHostname("127.0.0.1"), true);
    assert.equal(isLocalHostname("[::1]"), true);
    assert.equal(isLocalHostname("[::1]:8080"), true);
    assert.equal(isLocalHostname("0.0.0.0"), true);
    assert.equal(
      isLocalHostname("kolu-worker-production.up.railway.app"),
      false
    );
  });
});

describe("resolveQStashVerifyUrl", () => {
  afterEach(() => {
    restoreEnv();
  });

  it("rebuilds the Railway URL from QSTASH_WORKER_BASE_URL when request.url is localhost", () => {
    setEnv({
      QSTASH_WORKER_BASE_URL: "https://kolu-worker-production.up.railway.app",
    });
    const request = requestFor(
      "https://localhost:8080/api/webhooks/recall/worker"
    );
    assert.equal(
      resolveQStashVerifyUrl(request),
      "https://kolu-worker-production.up.railway.app/api/webhooks/recall/worker"
    );
  });

  it("rebuilds the Railway URL from x-forwarded-host and x-forwarded-proto", () => {
    setEnv({});
    const request = requestFor(
      "https://localhost:8080/api/webhooks/recall/worker",
      {
        "x-forwarded-host": "kolu-worker-production.up.railway.app",
        "x-forwarded-proto": "https",
      }
    );
    assert.equal(
      resolveQStashVerifyUrl(request),
      "https://kolu-worker-production.up.railway.app/api/webhooks/recall/worker"
    );
  });

  it("defaults a public forwarded host to https when proto is missing", () => {
    setEnv({});
    const request = requestFor("http://localhost:8080/api/agent/callback", {
      "x-forwarded-host": "kolu-worker-production.up.railway.app",
    });
    assert.equal(
      resolveQStashVerifyUrl(request),
      "https://kolu-worker-production.up.railway.app/api/agent/callback"
    );
  });

  it("ignores a localhost forwarded host and uses RAILWAY_PUBLIC_DOMAIN", () => {
    setEnv({
      RAILWAY_PUBLIC_DOMAIN: "kolu-worker-production.up.railway.app",
    });
    const request = requestFor("https://localhost:8080/api/forge/poll", {
      "x-forwarded-host": "localhost:8080",
      "x-forwarded-proto": "https",
    });
    assert.equal(
      resolveQStashVerifyUrl(request),
      "https://kolu-worker-production.up.railway.app/api/forge/poll"
    );
  });

  it("keeps the query string from request.url", () => {
    setEnv({
      QSTASH_WORKER_BASE_URL: "https://kolu-worker-production.up.railway.app",
    });
    const request = requestFor(
      "https://localhost:8080/api/workflows/missions?foo=1"
    );
    assert.equal(
      resolveQStashVerifyUrl(request),
      "https://kolu-worker-production.up.railway.app/api/workflows/missions?foo=1"
    );
  });

  it("uses PUBLIC_API_BASE_URL for primary event and recipe routes", () => {
    setEnv({
      PUBLIC_API_BASE_URL: "https://yed.example.com",
      QSTASH_WORKER_BASE_URL: "https://kolu-worker-production.up.railway.app",
    });
    assert.equal(
      configuredQstashVerifyOrigin("/api/agent/event"),
      "https://yed.example.com"
    );
    assert.equal(
      resolveQStashVerifyUrl(
        requestFor("https://localhost:3000/api/agent/recipes")
      ),
      "https://yed.example.com/api/agent/recipes"
    );
  });

  it("falls back to request.url when no public origin is available", () => {
    setEnv({});
    const request = requestFor("http://localhost:3000/api/agent/callback");
    assert.equal(
      resolveQStashVerifyUrl(request),
      "http://localhost:3000/api/agent/callback"
    );
  });
});

describe("resolveQStashServeBaseUrl", () => {
  afterEach(() => {
    restoreEnv();
  });

  it("prefers the worker origin, then the Railway public domain", () => {
    setEnv({
      PUBLIC_API_BASE_URL: "https://yed.example.com",
      QSTASH_WORKER_BASE_URL: "https://kolu-worker-production.up.railway.app/",
    });
    assert.equal(
      resolveQStashServeBaseUrl(),
      "https://kolu-worker-production.up.railway.app"
    );

    setEnv({
      PUBLIC_API_BASE_URL: "https://yed.example.com",
      RAILWAY_PUBLIC_DOMAIN: "kolu-worker-production.up.railway.app",
    });
    assert.equal(
      railwayPublicOrigin(),
      "https://kolu-worker-production.up.railway.app"
    );
    assert.equal(
      resolveQStashServeBaseUrl(),
      "https://kolu-worker-production.up.railway.app"
    );
  });
});
