import { createHash, randomBytes } from "node:crypto";

// Links sent by email. The raw token only ever lives in the email; the database
// keeps its SHA-256 hash, so a leaked table cannot be replayed.
export const AUTH_TOKEN_PURPOSES = ["verify_email", "reset_password"] as const;
export type AuthTokenPurpose = (typeof AUTH_TOKEN_PURPOSES)[number];

const HOUR_MS = 60 * 60 * 1000;

export const AUTH_TOKEN_LIFETIME_MS: Record<AuthTokenPurpose, number> = {
  reset_password: HOUR_MS,
  verify_email: 24 * HOUR_MS,
};

// Asking again sooner than this returns the same reply without a new email.
export const AUTH_EMAIL_COOLDOWN_MS = 60 * 1000;

export function newRawToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function tokenExpiry(purpose: AuthTokenPurpose, now: Date): Date {
  return new Date(now.getTime() + AUTH_TOKEN_LIFETIME_MS[purpose]);
}
