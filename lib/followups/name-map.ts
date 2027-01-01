import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { participantNameMap } from "@/lib/db/schema";
import { normalizeEmail } from "@/lib/followups/contact-rules";
import { nameKey } from "@/lib/meetings/participant-email";

export type NameEmailRecord = {
  declined: boolean;
  email: string | null;
  source: string;
};

export async function lookupNameEmail(
  userId: string,
  name: string
): Promise<string | null> {
  const record = await lookupNameRecord(userId, name);
  if (!record || record.declined) {
    return null;
  }
  return record.email;
}

export async function lookupNameRecord(
  userId: string,
  name: string
): Promise<NameEmailRecord | null> {
  const key = nameKey(name);
  if (!key) {
    return null;
  }
  const [row] = await db
    .select({
      declined: participantNameMap.declined,
      email: participantNameMap.email,
      source: participantNameMap.source,
    })
    .from(participantNameMap)
    .where(
      and(
        eq(participantNameMap.userId, userId),
        eq(participantNameMap.nameKey, key)
      )
    )
    .limit(1);
  if (!row) {
    return null;
  }
  return {
    declined: row.declined,
    email: normalizeEmail(row.email),
    source: row.source,
  };
}

export async function saveNameEmail(input: {
  declined?: boolean;
  email: string;
  name: string;
  source?: "owner_confirmed" | "participant_stated";
  userId: string;
}): Promise<void> {
  const key = nameKey(input.name);
  const email = normalizeEmail(input.email);
  if (!key || !email) {
    return;
  }
  const source = input.source ?? "owner_confirmed";
  await db
    .insert(participantNameMap)
    .values({
      declined: Boolean(input.declined),
      email,
      nameKey: key,
      source,
      userId: input.userId,
    })
    .onConflictDoUpdate({
      set: {
        declined: Boolean(input.declined),
        email,
        source,
        updatedAt: new Date(),
      },
      target: [participantNameMap.userId, participantNameMap.nameKey],
    });
}

export async function saveNameDecline(input: {
  name: string;
  userId: string;
}): Promise<void> {
  const key = nameKey(input.name);
  if (!key) {
    return;
  }
  const existing = await lookupNameRecord(input.userId, input.name);
  await db
    .insert(participantNameMap)
    .values({
      declined: true,
      email: existing?.email ?? null,
      nameKey: key,
      source: existing?.source ?? "participant_stated",
      userId: input.userId,
    })
    .onConflictDoUpdate({
      set: { declined: true, updatedAt: new Date() },
      target: [participantNameMap.userId, participantNameMap.nameKey],
    });
}
