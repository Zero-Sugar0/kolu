import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isPublicHoldMusic,
  isPublicReadApi,
  isPublicWebhookRoute,
  PUBLIC_WEBHOOK_ROUTES,
  shouldBootstrapGuest,
} from "./public-webhook-routes";

describe("public webhook routes", () => {
  it("lets QStash recipe ticks through the proxy, like the daily check", () => {
    assert.equal(isPublicWebhookRoute("/api/agent/recipes"), true);
    assert.equal(isPublicWebhookRoute("/api/agent/recipes-tick"), true);
    assert.equal(isPublicWebhookRoute("/api/agent/daily-check"), true);
    assert.equal(isPublicWebhookRoute("/api/missions/watchdog"), true);
    assert.equal(isPublicWebhookRoute("/api/agent/followup"), true);
    assert.equal(isPublicWebhookRoute("/api/agent/memory-maintain"), true);
  });

  it("lets Twilio reach the voice hold webhook", () => {
    assert.equal(isPublicWebhookRoute("/api/voice/hold"), true);
    assert.equal(isPublicWebhookRoute("/api/voice/status"), true);
    assert.equal(isPublicWebhookRoute("/api/voice/amd"), true);
  });

  it("still requires a session for ordinary app APIs", () => {
    assert.equal(isPublicWebhookRoute("/api/recipes"), false);
    assert.equal(isPublicWebhookRoute("/api/voice/business"), false);
    assert.equal(isPublicWebhookRoute("/api/voice/hold/extra"), false);
    assert.equal(isPublicWebhookRoute("/api/voice"), false);
    assert.equal(isPublicWebhookRoute("/api/apps"), false);
  });

  it("serves only the bundled hold track without a session", () => {
    assert.equal(isPublicHoldMusic("/hold-music.wav"), true);
    assert.equal(isPublicHoldMusic("/hold-music-soft.wav"), false);
    assert.equal(isPublicHoldMusic("/yed-logo.png"), false);
    assert.equal(isPublicHoldMusic("/hold-music.wav/"), false);
  });

  it("lists each public route once", () => {
    assert.equal(
      new Set(PUBLIC_WEBHOOK_ROUTES).size,
      PUBLIC_WEBHOOK_ROUTES.length
    );
  });
});

describe("guest bootstrap", () => {
  it("never starts a guest session from a page GET", () => {
    assert.equal(
      shouldBootstrapGuest({
        hasToken: false,
        method: "GET",
        routePath: "/",
      }),
      false
    );
    assert.equal(
      shouldBootstrapGuest({
        hasToken: false,
        method: "GET",
        routePath: "/chat",
      }),
      false
    );
  });

  it("does not start a guest session for HEAD probes of the homepage", () => {
    assert.equal(
      shouldBootstrapGuest({
        hasToken: false,
        method: "HEAD",
        routePath: "/",
      }),
      false
    );
  });

  it("does not redirect API calls or signed-in visits", () => {
    assert.equal(
      shouldBootstrapGuest({
        hasToken: false,
        method: "POST",
        routePath: "/api/agent/recipes",
      }),
      false
    );
    assert.equal(
      shouldBootstrapGuest({
        hasToken: true,
        method: "GET",
        routePath: "/",
      }),
      false
    );
  });

  it("lets the empty chat load models and top-up packs without a session", () => {
    assert.equal(isPublicReadApi("/api/models", "GET"), true);
    assert.equal(isPublicReadApi("/api/billing/topup", "GET"), true);
    assert.equal(isPublicReadApi("/api/billing/topup", "POST"), false);
    assert.equal(isPublicReadApi("/api/chat", "GET"), false);
  });
});
