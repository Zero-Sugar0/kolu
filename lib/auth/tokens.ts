import "server-only";

import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { authToken } from "@/lib/db/schema";
import {
  AUTH_EMAIL_COOLDOWN_MS,
  type AuthTokenPurpose,
  hashToken,
  newRawToken,
  tokenExpiry,
} from "./token-core";

// Creates a link for one purpose. Earlier unused links of that purpose stop working.
export async function issueAuthToken(
  userId: string,
  purpose: AuthTokenPurpose
): Promise<string> {
  const now = new Date();
  await db
    .update(authToken)
    .set({ usedAt: now })
    .where(
      and(
        eq(authToken.userId, userId),
        eq(authToken.purpose, purpose),
        isNull(authToken.usedAt)
      )
    );

  const raw = newRawToken();
  await db.insert(authToken).values({
    expiresAt: tokenExpiry(purpose, now),
    purpose,
    tokenHash: hashToken(raw),
    userId,
  });
  return raw;
}

// Uses a link once. Returns the owner's id, or null if the link is unknown,
// used, expired, or for another purpose. The update is conditional, so two
// clicks at the same time cannot both succeed.
export async function consumeAuthToken(
  raw: string,
  purpose: AuthTokenPurpose
): Promise<string | null> {
  const now = new Date();
  const [row] = await db
    .update(authToken)
    .set({ usedAt: now })
    .where(
      and(
        eq(authToken.tokenHash, hashToken(raw)),
        eq(authToken.purpose, purpose),
        isNull(authToken.usedAt),
        gt(authToken.expiresAt, now)
      )
    )
    .returning({ userId: authToken.userId });
  return row?.userId ?? null;
}

// True when a link of this purpose was sent very recently.
export async function linkSentRecently(
  userId: string,
  purpose: AuthTokenPurpose
): Promise<boolean> {
  const since = new Date(Date.now() - AUTH_EMAIL_COOLDOWN_MS);
  const [row] = await db
    .select({ id: authToken.id })
    .from(authToken)
    .where(
      and(
        eq(authToken.userId, userId),
        eq(authToken.purpose, purpose),
        gt(authToken.createdAt, since)
      )
    )
    .limit(1);
  return Boolean(row);
}

export async function retireAuthTokens(
  userId: string,
  purpose: AuthTokenPurpose
): Promise<void> {
  await db
    .update(authToken)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(authToken.userId, userId),
        eq(authToken.purpose, purpose),
        isNull(authToken.usedAt)
      )
    );
}
