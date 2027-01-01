import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { participantNameMap } from "@/lib/db/schema";
import { normalizeEmail } from "@/lib/followups/contact-rules";
import { nameKey } from "@/lib/meetings/participant-email";

export async function lookupNameEmail(
  userId: string,
  name: string
): Promise<string | null> {
  const key = nameKey(name);
  if (!key) {
    return null;
  }
  const [row] = await db
    .select({ email: participantNameMap.email })
    .from(participantNameMap)
    .where(
      and(
        eq(participantNameMap.userId, userId),
        eq(participantNameMap.nameKey, key)
      )
    )
    .limit(1);
  return normalizeEmail(row?.email);
}

export async function saveNameEmail(input: {
  email: string;
  name: string;
  userId: string;
}): Promise<void> {
  const key = nameKey(input.name);
  const email = normalizeEmail(input.email);
  if (!key || !email) {
    return;
  }
  await db
    .insert(participantNameMap)
    .values({
      email,
      nameKey: key,
      userId: input.userId,
    })
    .onConflictDoUpdate({
      set: { email, updatedAt: new Date() },
      target: [participantNameMap.userId, participantNameMap.nameKey],
    });
}
