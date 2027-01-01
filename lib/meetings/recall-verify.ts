import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

export type RecallWebhookSecrets = {
  svix: string;
  workspace: string;
};

function trimmedSecret(value: string | undefined): string {
  return value?.trim() ?? "";
}

export function recallWebhookSecrets(
  env: Record<string, string | undefined> = process.env
): RecallWebhookSecrets {
  return {
    svix: trimmedSecret(env.RECALL_SVIX_WEBHOOK_SECRET),
    workspace: trimmedSecret(env.RECALL_WORKSPACE_VERIFICATION_SECRET),
  };
}

function uniqueSecrets(values: string[]): string[] {
  const seen = new Set<string>();
  const secrets: string[] = [];
  for (const value of values) {
    if (!value || seen.has(value)) {
      continue;
    }
    seen.add(value);
    secrets.push(value);
  }
  return secrets;
}

// webhook-* headers come from workspace verification. svix-* headers come from
// a legacy Svix endpoint secret. Prefer the matching secret, then try the other.
export function orderedRecallWebhookSecrets(
  headers: Record<string, string>,
  secrets: RecallWebhookSecrets
): string[] {
  const usesWebhookHeaders = Boolean(
    headers["webhook-id"] ||
      headers["webhook-timestamp"] ||
      headers["webhook-signature"]
  );
  if (usesWebhookHeaders) {
    return uniqueSecrets([secrets.workspace, secrets.svix]);
  }
  return uniqueSecrets([secrets.svix, secrets.workspace]);
}

export function verifyRequestFromRecall({
  secret,
  headers,
  payload,
}: {
  secret: string;
  headers: Record<string, string>;
  payload: string | Buffer | null;
}): void {
  const messageId = headers["webhook-id"] ?? headers["svix-id"];
  const timestamp = headers["webhook-timestamp"] ?? headers["svix-timestamp"];
  const signatureHeader =
    headers["webhook-signature"] ?? headers["svix-signature"];
  if (!secret?.startsWith("whsec_")) {
    throw new Error("Recall verification secret is missing or invalid.");
  }
  if (
    !messageId ||
    !timestamp ||
    !signatureHeader ||
    Math.abs(Date.now() / 1000 - Number(timestamp)) > 300
  ) {
    throw new Error("Recall webhook headers are missing or expired.");
  }
  const signingKey = Buffer.from(secret.slice("whsec_".length), "base64");
  const body = Buffer.isBuffer(payload)
    ? payload.toString("utf8")
    : (payload ?? "");
  const expected = createHmac("sha256", signingKey)
    .update(`${messageId}.${timestamp}.${body}`)
    .digest();
  for (const versionedSignature of signatureHeader.split(" ")) {
    const [version, signature] = versionedSignature.split(",");
    if (version !== "v1" || !signature) {
      continue;
    }
    const received = Buffer.from(signature, "base64");
    if (
      received.length === expected.length &&
      timingSafeEqual(received, expected)
    ) {
      return;
    }
  }
  throw new Error("No matching Recall signature found.");
}

export function verifyRecallWebhookRequest({
  headers,
  payload,
  secrets = recallWebhookSecrets(),
}: {
  headers: Record<string, string>;
  payload: string | Buffer | null;
  secrets?: RecallWebhookSecrets;
}): void {
  const candidates = orderedRecallWebhookSecrets(headers, secrets);
  if (candidates.length === 0) {
    throw new Error("Recall verification secret is missing or invalid.");
  }
  let lastError: unknown;
  for (const secret of candidates) {
    try {
      verifyRequestFromRecall({ headers, payload, secret });
      return;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("No matching Recall signature found.");
}
