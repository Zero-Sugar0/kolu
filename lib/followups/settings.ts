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

export async function loadAutoSendRecap(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ autoSendRecap: user.autoSendRecap })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return row?.autoSendRecap === true;
}

export async function saveAutoSendRecap(
  userId: string,
  autoSendRecap: boolean
): Promise<boolean> {
  const [row] = await db
    .update(user)
    .set({ autoSendRecap, updatedAt: new Date() })
    .where(eq(user.id, userId))
    .returning({ autoSendRecap: user.autoSendRecap });
  return row?.autoSendRecap === true;
}
