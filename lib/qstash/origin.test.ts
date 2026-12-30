import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  canRegisterQstashSchedules,
  configuredQstashWorkerOrigin,
  destinationPath,
  normalizeHttpsOrigin,
  productionOrigin,
  QSTASH_PRIMARY_PATHS,
  QSTASH_WORKER_PATHS,
  qstashCallbackOrigin,
  qstashPrimaryUrl,
  qstashWorkerUrl,
} from "./origin";
import { schedulesForPath } from "./schedules";

const ENV_KEYS = [
  "PUBLIC_API_BASE_URL",
  "QSTASH_WORKER_BASE_URL",
  "RAILWAY_ENVIRONMENT",
  "RAILWAY_PUBLIC_DOMAIN",
  "VERCEL",
  "VERCEL_ENV",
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

snapshotEnv();

describe("normalizeHttpsOrigin", () => {
  it("strips a trailing slash and a path", () => {
    assert.equal(
      normalizeHttpsOrigin("https://yed.example.com/"),
      "https://yed.example.com"
    );
    assert.equal(
      normalizeHttpsOrigin("https://yed.example.com/app"),
      "https://yed.example.com"
    );
  });

  it("rejects localhost, http, and empty values", () => {
    assert.equal(normalizeHttpsOrigin("https://localhost"), null);
    assert.equal(normalizeHttpsOrigin("https://127.0.0.1"), null);
    assert.equal(normalizeHttpsOrigin("http://yed.example.com"), null);
    assert.equal(normalizeHttpsOrigin(""), null);
    assert.equal(normalizeHttpsOrigin("   "), null);
    assert.equal(normalizeHttpsOrigin(undefined), null);
  });
});

describe("QStash origins", () => {
  afterEach(() => {
    restoreEnv();
  });

  it("falls back to PUBLIC_API_BASE_URL when the worker URL is unset", () => {
    setEnv({ PUBLIC_API_BASE_URL: "https://yed.example.com/" });
    assert.equal(configuredQstashWorkerOrigin(), null);
    assert.equal(productionOrigin(), "https://yed.example.com");
    assert.equal(qstashCallbackOrigin(), "https://yed.example.com");
    assert.equal(
      qstashWorkerUrl("/api/agent/daily-check"),
      "https://yed.example.com/api/agent/daily-check"
    );
    assert.equal(
      qstashPrimaryUrl("/api/agent/recipes"),
      "https://yed.example.com/api/agent/recipes"
    );
  });

  it("falls back to the Vercel production host when no public URL is set", () => {
    setEnv({ VERCEL_PROJECT_PRODUCTION_URL: "yed.example.com" });
    assert.equal(productionOrigin(), "https://yed.example.com");
    assert.equal(qstashCallbackOrigin(), "https://yed.example.com");
  });

  it("sends worker routes to QSTASH_WORKER_BASE_URL and keeps primary routes on Vercel", () => {
    setEnv({
      PUBLIC_API_BASE_URL: "https://yed.example.com",
      QSTASH_WORKER_BASE_URL: "https://yed-worker.up.railway.app/",
    });
    assert.equal(
      configuredQstashWorkerOrigin(),
      "https://yed-worker.up.railway.app"
    );
    assert.equal(qstashCallbackOrigin(), "https://yed-worker.up.railway.app");
    assert.equal(productionOrigin(), "https://yed.example.com");

    for (const path of QSTASH_WORKER_PATHS) {
      assert.equal(
        qstashWorkerUrl(path),
        `https://yed-worker.up.railway.app${path}`
      );
    }
    for (const path of QSTASH_PRIMARY_PATHS) {
      assert.equal(qstashPrimaryUrl(path), `https://yed.example.com${path}`);
    }
  });

  it("refuses an unsafe worker URL instead of falling back", () => {
    setEnv({
      PUBLIC_API_BASE_URL: "https://yed.example.com",
      QSTASH_WORKER_BASE_URL: "https://localhost:3000",
    });
    assert.equal(configuredQstashWorkerOrigin(), null);
    assert.equal(qstashCallbackOrigin(), null);
  });

  it("treats an empty worker URL as unset off Vercel", () => {
    setEnv({
      PUBLIC_API_BASE_URL: "https://yed.example.com",
      QSTASH_WORKER_BASE_URL: "  ",
    });
    assert.equal(qstashCallbackOrigin(), "https://yed.example.com");
  });

  it("does not point worker callbacks at Vercel when the worker URL is missing", () => {
    setEnv({
      PUBLIC_API_BASE_URL: "https://yed.example.com",
      VERCEL: "1",
      VERCEL_ENV: "production",
    });
    assert.equal(qstashCallbackOrigin(), null);
  });

  it("does not point worker callbacks at Vercel when Railway is missing the worker URL", () => {
    setEnv({
      PUBLIC_API_BASE_URL: "https://yed.example.com",
      RAILWAY_PUBLIC_DOMAIN: "yed-worker.up.railway.app",
    });
    assert.equal(qstashCallbackOrigin(), null);
  });
});

describe("QStash schedule registration", () => {
  afterEach(() => {
    restoreEnv();
  });

  it("registers only on production or off Vercel", () => {
    setEnv({});
    assert.equal(canRegisterQstashSchedules(), true);
    setEnv({ VERCEL_ENV: "production" });
    assert.equal(canRegisterQstashSchedules(), true);
    setEnv({ VERCEL_ENV: "preview" });
    assert.equal(canRegisterQstashSchedules(), false);
    setEnv({ VERCEL_ENV: "development" });
    assert.equal(canRegisterQstashSchedules(), false);
  });
});

describe("schedule destination matching", () => {
  it("reads the path from a destination URL", () => {
    assert.equal(
      destinationPath("https://yed.example.com/api/agent/daily-check"),
      "/api/agent/daily-check"
    );
  });

  it("finds a previous Vercel schedule by path after the worker URL is set", () => {
    const matches = schedulesForPath(
      [
        {
          createdAt: 1,
          cron: "0 * * * *",
          destination: "https://yed.example.com/api/agent/daily-check",
          isPaused: false,
          method: "POST",
          retries: 3,
          scheduleId: "old",
        },
        {
          createdAt: 1,
          cron: "0 * * * *",
          destination: "https://yed.example.com/api/agent/recipes",
          isPaused: false,
          method: "POST",
          retries: 3,
          scheduleId: "recipes",
        },
      ],
      "/api/agent/daily-check"
    );
    assert.equal(matches.length, 1);
    assert.equal(matches.at(0)?.scheduleId, "old");
  });
});
