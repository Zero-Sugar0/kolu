import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { checkoutSuccessUrl } from "./checkout-url";

const originalAppUrl = process.env.APP_URL;
const originalPublic = process.env.PUBLIC_API_BASE_URL;
const originalVercel = process.env.VERCEL_URL;
const originalBasePath = process.env.NEXT_PUBLIC_BASE_PATH;

afterEach(() => {
  restore("APP_URL", originalAppUrl);
  restore("PUBLIC_API_BASE_URL", originalPublic);
  restore("VERCEL_URL", originalVercel);
  restore("NEXT_PUBLIC_BASE_PATH", originalBasePath);
});

function restore(name: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[name];
    return;
  }
  process.env[name] = value;
}

describe("checkout success URL", () => {
  it("uses APP_URL, not a request Host", () => {
    process.env.APP_URL = "https://app.example.com/";
    delete process.env.PUBLIC_API_BASE_URL;
    delete process.env.NEXT_PUBLIC_BASE_PATH;
    assert.equal(
      checkoutSuccessUrl(),
      "https://app.example.com/usage?tab=billing&checkout=success"
    );
  });

  it("falls back to PUBLIC_API_BASE_URL when APP_URL is unset", () => {
    delete process.env.APP_URL;
    process.env.PUBLIC_API_BASE_URL = "https://public.example.com";
    delete process.env.NEXT_PUBLIC_BASE_PATH;
    assert.equal(
      checkoutSuccessUrl(),
      "https://public.example.com/usage?tab=billing&checkout=success"
    );
  });
});
