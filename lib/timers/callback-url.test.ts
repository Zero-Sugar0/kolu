import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { getCallbackUrl } from "./service";

const ENV_KEYS = [
  "PUBLIC_API_BASE_URL",
  "QSTASH_WORKER_BASE_URL",
  "VERCEL",
  "VERCEL_PROJECT_PRODUCTION_URL",
] as const;

const saved = new Map<string, string | undefined>();
for (const key of ENV_KEYS) {
  saved.set(key, process.env[key]);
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

describe("timer callback URL", () => {
  afterEach(() => {
    restoreEnv();
  });

  it("keeps the production host when the worker URL is unset off Vercel", () => {
    delete process.env.QSTASH_WORKER_BASE_URL;
    delete process.env.VERCEL;
    process.env.PUBLIC_API_BASE_URL = "https://yed.example.com";
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "yed.example.com";
    assert.equal(
      getCallbackUrl(),
      "https://yed.example.com/api/agent/callback"
    );
  });

  it("refuses to send timer callbacks to Vercel when the worker URL is missing on Vercel", () => {
    delete process.env.QSTASH_WORKER_BASE_URL;
    process.env.VERCEL = "1";
    process.env.PUBLIC_API_BASE_URL = "https://yed.example.com";
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "yed.example.com";
    assert.throws(() => getCallbackUrl(), /QSTASH_WORKER_BASE_URL/);
  });

  it("sends timer callbacks to the worker origin when it is set", () => {
    process.env.QSTASH_WORKER_BASE_URL = "https://yed-worker.up.railway.app/";
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "yed.example.com";
    assert.equal(
      getCallbackUrl(),
      "https://yed-worker.up.railway.app/api/agent/callback"
    );
  });
});
