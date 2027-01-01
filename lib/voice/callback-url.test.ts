import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { twilioCallbackUrl } from "./callback-url";

const KEYS = [
  "PUBLIC_API_BASE_URL",
  "VERCEL_PROJECT_PRODUCTION_URL",
  "VERCEL_URL",
] as const;

const saved = new Map<string, string | undefined>();

function snapshot() {
  for (const key of KEYS) {
    saved.set(key, process.env[key]);
  }
}

function restore() {
  for (const key of KEYS) {
    const value = saved.get(key);
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

snapshot();

describe("twilioCallbackUrl", () => {
  afterEach(() => {
    restore();
  });

  it("rebuilds the public URL Twilio signed", () => {
    process.env.PUBLIC_API_BASE_URL = "https://yed.example.com";
    const request = new Request("https://localhost:8080/api/voice/status?x=1");
    assert.equal(
      twilioCallbackUrl(request),
      "https://yed.example.com/api/voice/status?x=1"
    );
  });

  it("falls back to request.url when no public origin is set", () => {
    for (const key of KEYS) {
      delete process.env[key];
    }
    const request = new Request("https://localhost:3000/api/voice/amd");
    assert.equal(twilioCallbackUrl(request), request.url);
  });
});
