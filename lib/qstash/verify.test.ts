import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { after, afterEach, describe, it } from "node:test";
import { Receiver } from "@upstash/qstash";
import { closeWebhookReplayClient } from "@/lib/webhooks/replay";
import { verifyQStashAppRouter, verifyQStashSignature } from "./verify";
import { resolveQStashVerifyUrl } from "./verify-url";

const ENV_KEYS = [
  "PUBLIC_API_BASE_URL",
  "QSTASH_CURRENT_SIGNING_KEY",
  "QSTASH_NEXT_SIGNING_KEY",
  "QSTASH_WORKER_BASE_URL",
  "RAILWAY_PUBLIC_DOMAIN",
  "VERCEL_PROJECT_PRODUCTION_URL",
] as const;

const CURRENT_KEY = "sig_current_test_key_for_qstash_verify";
const NEXT_KEY = "sig_next_test_key_for_qstash_verify";
const PUBLIC_WORKER = "https://kolu-worker-production.up.railway.app";
const WORKER_PATH = "/api/webhooks/recall/worker";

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

function setVerifyEnv() {
  for (const key of ENV_KEYS) {
    delete process.env[key];
  }
  process.env.QSTASH_CURRENT_SIGNING_KEY = CURRENT_KEY;
  process.env.QSTASH_NEXT_SIGNING_KEY = NEXT_KEY;
  process.env.QSTASH_WORKER_BASE_URL = PUBLIC_WORKER;
}

function base64urlJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function signQStashJwt(input: {
  body: string;
  key: string;
  url: string;
}): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64urlJson({ alg: "HS256", typ: "JWT" });
  const payload = base64urlJson({
    body: createHash("sha256").update(input.body).digest("base64url"),
    exp: now + 60,
    iat: now,
    iss: "Upstash",
    jti: `test-message-${now}-${Math.random()}`,
    nbf: now - 5,
    sub: input.url,
  });
  const data = `${header}.${payload}`;
  const signature = createHmac("sha256", input.key)
    .update(data)
    .digest("base64url");
  return `${data}.${signature}`;
}

snapshotEnv();

describe("QStash signature verification behind a reverse proxy", () => {
  afterEach(() => {
    restoreEnv();
  });

  it("accepts a JWT signed for the public Railway URL when request.url is localhost", async () => {
    setVerifyEnv();
    const body = JSON.stringify({ eventId: "evt_1" });
    const publicUrl = `${PUBLIC_WORKER}${WORKER_PATH}`;
    const request = new Request(`https://localhost:8080${WORKER_PATH}`, {
      body,
      headers: {
        "upstash-signature": signQStashJwt({
          body,
          key: CURRENT_KEY,
          url: publicUrl,
        }),
      },
      method: "POST",
    });

    assert.equal(resolveQStashVerifyUrl(request), publicUrl);

    const receiver = new Receiver({
      currentSigningKey: CURRENT_KEY,
      nextSigningKey: NEXT_KEY,
    });
    await assert.rejects(
      receiver.verify({
        body,
        signature: request.headers.get("upstash-signature") ?? "",
        url: request.url,
      }),
      /invalid subject/
    );

    await verifyQStashSignature({ body, request });
  });

  it("accepts the same JWT when the public URL comes from forwarded headers", async () => {
    setVerifyEnv();
    delete process.env.QSTASH_WORKER_BASE_URL;
    const body = JSON.stringify({ eventId: "evt_2" });
    const publicUrl = `${PUBLIC_WORKER}${WORKER_PATH}`;
    const request = new Request(`https://localhost:8080${WORKER_PATH}`, {
      body,
      headers: {
        "upstash-signature": signQStashJwt({
          body,
          key: CURRENT_KEY,
          url: publicUrl,
        }),
        "x-forwarded-host": "kolu-worker-production.up.railway.app",
        "x-forwarded-proto": "https",
      },
      method: "POST",
    });

    assert.equal(resolveQStashVerifyUrl(request), publicUrl);
    await verifyQStashSignature({ body, request });
  });

  it("lets verifyQStashAppRouter run the handler after a public-URL check", async () => {
    setVerifyEnv();
    const body = JSON.stringify({ ok: true });
    const publicUrl = `${PUBLIC_WORKER}/api/agent/callback`;
    const request = new Request("https://localhost:8080/api/agent/callback", {
      body,
      headers: {
        "upstash-signature": signQStashJwt({
          body,
          key: CURRENT_KEY,
          url: publicUrl,
        }),
      },
      method: "POST",
    });

    const handler = verifyQStashAppRouter(async (incoming) => {
      assert.equal(await incoming.text(), body);
      return Response.json({ accepted: true });
    });
    const response = await handler(request);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { accepted: true });
  });

  after(async () => {
    await closeWebhookReplayClient();
  });
});
