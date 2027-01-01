import "server-only";

import { and, eq, inArray, like } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { ownerSurfaced } from "@/lib/db/schema";

// Reads when each of these subjects was last shown to the owner.
export async function loadSurfacedAt(
  userId: string,
  subjects: string[]
): Promise<Map<string, Date>> {
  const found = new Map<string, Date>();
  if (subjects.length === 0) {
    return found;
  }
  const rows = await db
    .select({
      subject: ownerSurfaced.subject,
      surfacedAt: ownerSurfaced.surfacedAt,
    })
    .from(ownerSurfaced)
    .where(
      and(
        eq(ownerSurfaced.userId, userId),
        inArray(ownerSurfaced.subject, subjects)
      )
    );
  for (const row of rows) {
    found.set(row.subject, row.surfacedAt);
  }
  return found;
}

// Recent all-clear suggestions, so the next quiet check-in can pick a new one.
export async function loadRecentSuggestionSubjects(
  userId: string
): Promise<string[]> {
  const rows = await db
    .select({ subject: ownerSurfaced.subject })
    .from(ownerSurfaced)
    .where(
      and(
        eq(ownerSurfaced.userId, userId),
        like(ownerSurfaced.subject, "suggestion:%")
      )
    );
  return rows.map((row) => row.subject);
}

// Records that these subjects were shown to the owner, now.
export async function markSurfaced(
  userId: string,
  subjects: string[],
  now: Date
): Promise<void> {
  // Postgres rejects ON CONFLICT DO UPDATE when the same key appears twice
  // in one INSERT. Deduplicate first; skip the write when nothing remains.
  const unique = [...new Set(subjects)];
  if (unique.length === 0) {
    return;
  }
  await db
    .insert(ownerSurfaced)
    .values(unique.map((subject) => ({ subject, surfacedAt: now, userId })))
    .onConflictDoUpdate({
      set: { surfacedAt: now },
      target: [ownerSurfaced.userId, ownerSurfaced.subject],
    });
}
