import "server-only";

// Encrypts the Twilio auth token of each subaccount before it is stored.
// AES-256-GCM with a random nonce per value. The key is VOICE_ENCRYPTION_KEY, a
// base64 string that decodes to 32 bytes.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function encryptionKey(): Buffer {
  const raw = process.env.VOICE_ENCRYPTION_KEY;
  if (!raw) {
    throw new Error("VOICE_ENCRYPTION_KEY is not set");
  }
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) {
    throw new Error("VOICE_ENCRYPTION_KEY must decode to 32 bytes");
  }
  return key;
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, body].map((part) => part.toString("base64")).join(".");
}

export function decryptSecret(value: string): string {
  const [ivPart, tagPart, bodyPart] = value.split(".");
  if (!(ivPart && tagPart && bodyPart)) {
    throw new Error("Stored secret is malformed");
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    encryptionKey(),
    Buffer.from(ivPart, "base64")
  );
  decipher.setAuthTag(Buffer.from(tagPart, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(bodyPart, "base64")),
    decipher.final(),
  ]).toString("utf8");
}
