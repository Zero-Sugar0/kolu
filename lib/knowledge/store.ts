import "server-only";

import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { knowledgeEntry } from "@/lib/db/schema";
import {
  KNOWLEDGE_LIMIT_PER_OWNER,
  type KnowledgeInput,
  scoreEntry,
  searchTerms,
  validateKnowledge,
} from "@/lib/knowledge/rules";
import { PublicError } from "@/lib/public-error";

export function listKnowledge(userId: string, limit = 100) {
  return db
    .select({
      content: knowledgeEntry.content,
      createdAt: knowledgeEntry.createdAt,
      id: knowledgeEntry.id,
      source: knowledgeEntry.source,
      tags: knowledgeEntry.tags,
      title: knowledgeEntry.title,
      updatedAt: knowledgeEntry.updatedAt,
      userId: knowledgeEntry.userId,
    })
    .from(knowledgeEntry)
    .where(eq(knowledgeEntry.userId, userId))
    .orderBy(desc(knowledgeEntry.updatedAt))
    .limit(limit);
}

export async function getKnowledge(userId: string, id: string) {
  const [row] = await db
    .select({
      content: knowledgeEntry.content,
      createdAt: knowledgeEntry.createdAt,
      id: knowledgeEntry.id,
      source: knowledgeEntry.source,
      tags: knowledgeEntry.tags,
      title: knowledgeEntry.title,
      updatedAt: knowledgeEntry.updatedAt,
      userId: knowledgeEntry.userId,
    })
    .from(knowledgeEntry)
    .where(and(eq(knowledgeEntry.id, id), eq(knowledgeEntry.userId, userId)))
    .limit(1);
  return row ?? null;
}

// The entries that best match a question. Ordering is by relevance, then recency.
export async function searchKnowledge(
  userId: string,
  query: string,
  limit = 5
) {
  try {
    const { searchKnowledgeHybrid } = await import("@/lib/memory/search");
    const hybrid = await searchKnowledgeHybrid(userId, query, limit);
    if (hybrid.length > 0) {
      return hybrid;
    }
  } catch {
    // Keyword ranking below still runs when embeddings are missing.
  }
  const terms = searchTerms(query);
  const entries = await listKnowledge(userId);
  return entries
    .map((entry) => ({ entry, score: scoreEntry(entry, terms) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.entry);
}

export async function createKnowledge(
  userId: string,
  input: KnowledgeInput,
  source: "owner" | "approved" = "owner"
) {
  const count = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(knowledgeEntry)
    .where(eq(knowledgeEntry.userId, userId));
  if ((count[0]?.count ?? 0) >= KNOWLEDGE_LIMIT_PER_OWNER) {
    throw new PublicError(
      `The knowledge base holds at most ${KNOWLEDGE_LIMIT_PER_OWNER} entries.`
    );
  }
  const entry = validateKnowledge(input);
  const [row] = await db
    .insert(knowledgeEntry)
    .values({ ...entry, source, userId })
    .returning();
  const { indexKnowledgeEntry } = await import("@/lib/memory/index-write");
  await indexKnowledgeEntry({
    content: row.content,
    id: row.id,
    title: row.title,
    userId,
  }).catch(() => undefined);
  return row;
}

// Adds several entries at once: one count, every entry validated before any
// row is written, and one insert. Used for uploads and the settings profile.
export async function createKnowledgeBatch(
  userId: string,
  inputs: KnowledgeInput[],
  source: "owner" | "approved" = "owner"
) {
  if (inputs.length === 0) {
    return [];
  }
  const count = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(knowledgeEntry)
    .where(eq(knowledgeEntry.userId, userId));
  if ((count[0]?.count ?? 0) + inputs.length > KNOWLEDGE_LIMIT_PER_OWNER) {
    throw new PublicError(
      `The knowledge base holds at most ${KNOWLEDGE_LIMIT_PER_OWNER} entries.`
    );
  }
  const rows = inputs.map((input) => ({
    ...validateKnowledge(input),
    source,
    userId,
  }));
  const saved = await db.insert(knowledgeEntry).values(rows).returning();
  const { indexKnowledgeEntry } = await import("@/lib/memory/index-write");
  await Promise.all(
    saved.map((row) =>
      indexKnowledgeEntry({
        content: row.content,
        id: row.id,
        title: row.title,
        userId,
      }).catch(() => undefined)
    )
  );
  return saved;
}

export async function updateKnowledge(
  userId: string,
  id: string,
  input: KnowledgeInput,
  source: "owner" | "approved" = "owner"
) {
  const entry = validateKnowledge(input);
  const [row] = await db
    .update(knowledgeEntry)
    .set({ ...entry, source, updatedAt: new Date() })
    .where(and(eq(knowledgeEntry.id, id), eq(knowledgeEntry.userId, userId)))
    .returning();
  if (row) {
    const { indexKnowledgeEntry } = await import("@/lib/memory/index-write");
    await indexKnowledgeEntry({
      content: row.content,
      id: row.id,
      title: row.title,
      userId,
    }).catch(() => undefined);
  }
  return row ?? null;
}

export async function deleteKnowledge(
  userId: string,
  id: string
): Promise<boolean> {
  const rows = await db
    .delete(knowledgeEntry)
    .where(and(eq(knowledgeEntry.id, id), eq(knowledgeEntry.userId, userId)))
    .returning({ id: knowledgeEntry.id });
  return rows.length > 0;
}

// Applies a knowledge change that the owner approved. The proposal names the entry
// to change (or none, to add one); it carries the full new content.
export async function applyKnowledgeProposal(
  userId: string,
  payload: Record<string, unknown> | null
) {
  if (!payload) {
    return;
  }
  const input: KnowledgeInput = {
    content: String(payload.content ?? ""),
    tags: Array.isArray(payload.tags) ? (payload.tags as string[]) : [],
    title: String(payload.title ?? ""),
  };
  if (typeof payload.entryId === "string") {
    await updateKnowledge(userId, payload.entryId, input, "approved");
  } else {
    await createKnowledge(userId, input, "approved");
  }
}
