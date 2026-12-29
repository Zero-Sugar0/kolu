import "server-only";

import { eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";

export type PreferredMailApp = "gmail" | "outlook";

export async function loadPreferredMailApp(
  userId: string
): Promise<PreferredMailApp> {
  const [row] = await db
    .select({ preferredMailApp: user.preferredMailApp })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return row?.preferredMailApp === "outlook" ? "outlook" : "gmail";
}

export async function savePreferredMailApp(
  userId: string,
  preferredMailApp: PreferredMailApp
): Promise<PreferredMailApp> {
  const [row] = await db
    .update(user)
    .set({ preferredMailApp, updatedAt: new Date() })
    .where(eq(user.id, userId))
    .returning({ preferredMailApp: user.preferredMailApp });
  return row?.preferredMailApp === "outlook" ? "outlook" : "gmail";
}

export async function loadPreferredMailAccountId(
  userId: string,
  toolkit: PreferredMailApp
): Promise<string | null> {
  const [row] = await db
    .select({
      preferredGmailAccountId: user.preferredGmailAccountId,
      preferredOutlookAccountId: user.preferredOutlookAccountId,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  const value =
    toolkit === "outlook"
      ? row?.preferredOutlookAccountId
      : row?.preferredGmailAccountId;
  return value?.trim() ? value : null;
}

export async function savePreferredMailAccountId(
  userId: string,
  toolkit: PreferredMailApp,
  accountId: string | null
): Promise<string | null> {
  const [row] = await db
    .update(user)
    .set(
      toolkit === "outlook"
        ? { preferredOutlookAccountId: accountId, updatedAt: new Date() }
        : { preferredGmailAccountId: accountId, updatedAt: new Date() }
    )
    .where(eq(user.id, userId))
    .returning({
      preferredGmailAccountId: user.preferredGmailAccountId,
      preferredOutlookAccountId: user.preferredOutlookAccountId,
    });
  const value =
    toolkit === "outlook"
      ? row?.preferredOutlookAccountId
      : row?.preferredGmailAccountId;
  return value?.trim() ? value : null;
}
