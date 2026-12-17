import "server-only";

import { and, eq, like } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { knowledgeEntry } from "@/lib/db/schema";
import type { BusinessFacts } from "@/lib/voice/business";
import { PROFILE_TITLE, profileEntries } from "./business-profile-core";
import { createKnowledgeBatch } from "./store";

export async function syncBusinessProfile(
  userId: string,
  facts: BusinessFacts
): Promise<void> {
  await db
    .delete(knowledgeEntry)
    .where(
      and(
        eq(knowledgeEntry.userId, userId),
        like(knowledgeEntry.title, `${PROFILE_TITLE}%`)
      )
    );
  await createKnowledgeBatch(
    userId,
    profileEntries(facts).map((entry) => ({ ...entry, tags: ["settings"] })),
    "owner"
  );
}
