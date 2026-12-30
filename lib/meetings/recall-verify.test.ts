import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, it } from "node:test";
import {
  orderedRecallWebhookSecrets,
  recallWebhookSecrets,
  verifyRecallWebhookRequest,
} from "@/lib/meetings/recall-verify";

const WORKSPACE_SECRET = `whsec_${Buffer.from("workspace-secret-key").toString("base64")}`;
const SVIX_SECRET = `whsec_${Buffer.from("svix-secret-key-value").toString("base64")}`;
const PAYLOAD = '{"event":"bot.joining_call"}';

function sign(secret: string, id: string, timestamp: string, payload: string) {
  const key = Buffer.from(secret.slice("whsec_".length), "base64");
  return createHmac("sha256", key)
    .update(`${id}.${timestamp}.${payload}`)
    .digest("base64");
}

function webhookHeaders(secret: string) {
  const id = "msg_workspace";
  const timestamp = String(Math.floor(Date.now() / 1000));
  return {
    "webhook-id": id,
    "webhook-signature": `v1,${sign(secret, id, timestamp, PAYLOAD)}`,
    "webhook-timestamp": timestamp,
  };
}

function svixHeaders(secret: string) {
  const id = "msg_svix";
  const timestamp = String(Math.floor(Date.now() / 1000));
  return {
    "svix-id": id,
    "svix-signature": `v1,${sign(secret, id, timestamp, PAYLOAD)}`,
    "svix-timestamp": timestamp,
  };
}

describe("recallWebhookSecrets", () => {
  it("trims both secrets and ignores blanks", () => {
    assert.deepEqual(
      recallWebhookSecrets({
        RECALL_SVIX_WEBHOOK_SECRET: "  ",
        RECALL_WORKSPACE_VERIFICATION_SECRET: ` ${WORKSPACE_SECRET} `,
      }),
      { svix: "", workspace: WORKSPACE_SECRET }
    );
  });
});

describe("orderedRecallWebhookSecrets", () => {
  it("prefers the workspace secret for webhook headers", () => {
    assert.deepEqual(
      orderedRecallWebhookSecrets(
        { "webhook-id": "msg_1" },
        { svix: SVIX_SECRET, workspace: WORKSPACE_SECRET }
      ),
      [WORKSPACE_SECRET, SVIX_SECRET]
    );
  });

  it("prefers the Svix secret for svix headers", () => {
    assert.deepEqual(
      orderedRecallWebhookSecrets(
        { "svix-id": "msg_1" },
        { svix: SVIX_SECRET, workspace: WORKSPACE_SECRET }
      ),
      [SVIX_SECRET, WORKSPACE_SECRET]
    );
  });
});

describe("verifyRecallWebhookRequest", () => {
  it("accepts a workspace signature even when the Svix secret is also set", () => {
    verifyRecallWebhookRequest({
      headers: webhookHeaders(WORKSPACE_SECRET),
      payload: PAYLOAD,
      secrets: { svix: SVIX_SECRET, workspace: WORKSPACE_SECRET },
    });
  });

  it("falls back to the Svix secret when webhook headers were signed with it", () => {
    verifyRecallWebhookRequest({
      headers: webhookHeaders(SVIX_SECRET),
      payload: PAYLOAD,
      secrets: { svix: SVIX_SECRET, workspace: WORKSPACE_SECRET },
    });
  });

  it("accepts a Svix signature on a legacy account", () => {
    verifyRecallWebhookRequest({
      headers: svixHeaders(SVIX_SECRET),
      payload: PAYLOAD,
      secrets: { svix: SVIX_SECRET, workspace: WORKSPACE_SECRET },
    });
  });

  it("falls back to the workspace secret for svix headers", () => {
    verifyRecallWebhookRequest({
      headers: svixHeaders(WORKSPACE_SECRET),
      payload: PAYLOAD,
      secrets: { svix: SVIX_SECRET, workspace: WORKSPACE_SECRET },
    });
  });

  it("fails when no configured secret matches", () => {
    assert.throws(
      () =>
        verifyRecallWebhookRequest({
          headers: webhookHeaders(WORKSPACE_SECRET),
          payload: PAYLOAD,
          secrets: { svix: SVIX_SECRET, workspace: "" },
        }),
      /No matching Recall signature found/
    );
  });

  it("fails when no secret is configured", () => {
    assert.throws(
      () =>
        verifyRecallWebhookRequest({
          headers: webhookHeaders(WORKSPACE_SECRET),
          payload: PAYLOAD,
          secrets: { svix: "", workspace: "" },
        }),
      /missing or invalid/
    );
  });
});
