import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contentSecurityPolicy, STATIC_SECURITY_HEADERS } from "./headers";

describe("contentSecurityPolicy", () => {
  it("blocks framing and objects", () => {
    const csp = contentSecurityPolicy("production");
    assert.match(csp, /frame-ancestors 'none'/);
    assert.match(csp, /object-src 'none'/);
    assert.equal(csp.includes("'unsafe-eval'"), false);
    assert.match(csp, /upgrade-insecure-requests/);
  });

  it("allows unsafe-eval only in development", () => {
    const csp = contentSecurityPolicy("development");
    assert.match(csp, /'unsafe-eval'/);
    assert.equal(csp.includes("upgrade-insecure-requests"), false);
  });

  it("allows the third parties the UI actually loads", () => {
    const csp = contentSecurityPolicy("production");
    assert.match(csp, /cdn\.jsdelivr\.net/);
    assert.match(csp, /wss:\/\/api\.deepgram\.com/);
    assert.match(csp, /va\.vercel-scripts\.com/);
    assert.match(csp, /vitals\.vercel-insights\.com/);
    assert.match(csp, /api\.vercel\.com/);
  });
});

describe("STATIC_SECURITY_HEADERS", () => {
  it("sets HSTS, nosniff, referrer, frame, and permissions policies", () => {
    const keys = STATIC_SECURITY_HEADERS.map((header) => header.key);
    assert.deepEqual(keys, [
      "X-Content-Type-Options",
      "Referrer-Policy",
      "Strict-Transport-Security",
      "X-Frame-Options",
      "Permissions-Policy",
    ]);
  });
});
