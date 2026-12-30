import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { getPollUrl } from "./queue";

const ENV_KEYS = [
  "PUBLIC_API_BASE_URL",
  "QSTASH_WORKER_BASE_URL",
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

describe("forge poll URL", () => {
  afterEach(() => {
    restoreEnv();
  });

  it("keeps the public origin when the worker URL is unset", () => {
    delete process.env.QSTASH_WORKER_BASE_URL;
    process.env.PUBLIC_API_BASE_URL = "https://yed.example.com/";
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    assert.equal(getPollUrl(), "https://yed.example.com/api/forge/poll");
  });

  it("sends forge polls to the worker origin when it is set", () => {
    process.env.PUBLIC_API_BASE_URL = "https://yed.example.com";
    process.env.QSTASH_WORKER_BASE_URL = "https://yed-worker.up.railway.app";
    assert.equal(
      getPollUrl(),
      "https://yed-worker.up.railway.app/api/forge/poll"
    );
  });
});
