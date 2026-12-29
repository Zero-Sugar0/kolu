import "server-only";

import { eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";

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
