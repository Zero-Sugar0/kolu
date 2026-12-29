import "server-only";

import { and, eq, isNull } from "drizzle-orm";
import { writeMemoryFile } from "@/lib/business/memory-files";
import { db } from "@/lib/db/queries";
import { contactInteraction, interactionFollowup } from "@/lib/db/schema";
import { listInteractionContacts } from "@/lib/followups/contacts";
import type { FollowupPlan } from "@/lib/followups/plan";
import { parseFollowupKey } from "@/lib/followups/rules";

function clip(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export function interactionNoteText(input: {
  followupKey: string;
  plan: FollowupPlan | null;
}): string {
  const summary = clip(input.plan?.summary ?? "No summary was stored.", 400);
  const commitments = (input.plan?.commitments ?? [])
    .slice(0, 6)
    .map((item) => item.description)
    .join("; ");
  return [
    `${new Date().toISOString().slice(0, 10)} ${input.followupKey}: ${summary}`,
    commitments ? `Open items: ${commitments}` : null,
  ]
    .filter(Boolean)
    .join(" ");
}

// Writes the extraction summary once. No extra model call.
export async function writeInteractionMemory(input: {
  followupKey: string;
  plan: FollowupPlan | null;
  userId: string;
}): Promise<boolean> {
  const [row] = await db
    .select({
      memoryNoteWrittenAt: interactionFollowup.memoryNoteWrittenAt,
    })
    .from(interactionFollowup)
    .where(
      and(
        eq(interactionFollowup.key, input.followupKey),
        eq(interactionFollowup.userId, input.userId)
      )
    )
    .limit(1);
  if (!row || row.memoryNoteWrittenAt) {
    return false;
  }
  const claimed = await db
    .update(interactionFollowup)
    .set({ memoryNoteWrittenAt: new Date(), updatedAt: new Date() })
    .where(
      and(
        eq(interactionFollowup.key, input.followupKey),
        eq(interactionFollowup.userId, input.userId),
        isNull(interactionFollowup.memoryNoteWrittenAt)
      )
    )
    .returning({ key: interactionFollowup.key });
  if (claimed.length === 0) {
    return false;
  }
  const note = interactionNoteText({
    followupKey: input.followupKey,
    plan: input.plan,
  });
  await writeMemoryFile({
    content: note,
    description: "Notes from meetings and calls",
    mode: "append",
    rawName: "interactions",
    userId: input.userId,
  });
  const source = parseFollowupKey(input.followupKey);
  const contacts = await listInteractionContacts(
    input.userId,
    input.followupKey
  );
  for (const person of contacts) {
    // biome-ignore lint/performance/noAwaitInLoops: each linked contact gets one timeline row
    await db
      .update(contactInteraction)
      .set({
        kind: source?.kind === "call" ? "call" : "meeting",
        occurredAt: new Date(),
        summary: clip(input.plan?.summary ?? note, 800),
      })
      .where(
        and(
          eq(contactInteraction.userId, input.userId),
          eq(contactInteraction.contactId, person.id),
          eq(contactInteraction.followupKey, input.followupKey)
        )
      );
  }
  return true;
}
