import "server-only";

import { and, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  businessMemory,
  knowledgeEntry,
  memoryFileChunk,
} from "@/lib/db/schema";
import { embedOne } from "@/lib/memory/embed";
import { keywordScore, rankHybrid } from "@/lib/memory/hybrid";

function vectorLiteral(values: number[]): string {
  return `[${values.join(",")}]`;
}

export async function searchBusinessMemoryHybrid(
  userId: string,
  query: string,
  limit = 10
) {
  const rows = await db
    .select({
      content: businessMemory.content,
      id: businessMemory.id,
      key: businessMemory.key,
      kind: businessMemory.kind,
    })
    .from(businessMemory)
    .where(
      and(
        eq(businessMemory.userId, userId),
        sql`(${businessMemory.key} ILIKE ${`%${query}%`} OR ${businessMemory.content} ILIKE ${`%${query}%`})`
      )
    )
    .limit(Math.max(limit * 4, 20));
  if (rows.length === 0) {
    const recent = await db
      .select({
        content: businessMemory.content,
        id: businessMemory.id,
        key: businessMemory.key,
        kind: businessMemory.kind,
      })
      .from(businessMemory)
      .where(eq(businessMemory.userId, userId))
      .limit(Math.max(limit * 4, 20));
    rows.push(...recent);
  }
  const embedding = await embedOne(query);
  let vectorById = new Map<string, number>();
  if (embedding) {
    try {
      const ranked = await db
        .select({
          id: businessMemory.id,
          score: sql<number>`1 - (${businessMemory.embedding} <=> ${vectorLiteral(embedding)}::vector)`,
        })
        .from(businessMemory)
        .where(
          and(
            eq(businessMemory.userId, userId),
            isNotNull(businessMemory.embedding)
          )
        );
      vectorById = new Map(
        ranked.map((row) => [row.id, Number(row.score) || 0])
      );
    } catch {
      vectorById = new Map();
    }
  }
  return rankHybrid(
    rows.map((row) => ({
      item: row,
      keyword: keywordScore(`${row.key} ${row.content}`, query),
      vector: vectorById.get(row.id) ?? 0,
    })),
    limit
  );
}

export async function searchKnowledgeHybrid(
  userId: string,
  query: string,
  limit = 5
) {
  const rows = await db
    .select()
    .from(knowledgeEntry)
    .where(
      and(
        eq(knowledgeEntry.userId, userId),
        sql`(${knowledgeEntry.title} ILIKE ${`%${query}%`} OR ${knowledgeEntry.content} ILIKE ${`%${query}%`})`
      )
    )
    .limit(Math.max(limit * 4, 20));
  if (rows.length === 0) {
    const recent = await db
      .select()
      .from(knowledgeEntry)
      .where(eq(knowledgeEntry.userId, userId))
      .limit(Math.max(limit * 4, 20));
    rows.push(...recent);
  }
  const embedding = await embedOne(query);
  let vectorById = new Map<string, number>();
  if (embedding) {
    try {
      const ranked = await db
        .select({
          id: knowledgeEntry.id,
          score: sql<number>`1 - (${knowledgeEntry.embedding} <=> ${vectorLiteral(embedding)}::vector)`,
        })
        .from(knowledgeEntry)
        .where(
          and(
            eq(knowledgeEntry.userId, userId),
            isNotNull(knowledgeEntry.embedding)
          )
        )
        .orderBy(
          sql`${knowledgeEntry.embedding} <=> ${vectorLiteral(embedding)}::vector`
        )
        .limit(Math.max(limit * 4, 20));
      vectorById = new Map(
        ranked.map((row) => [row.id, Number(row.score) || 0])
      );
    } catch {
      vectorById = new Map();
    }
  }
  return rankHybrid(
    rows.map((row) => ({
      item: row,
      keyword: keywordScore(`${row.title} ${row.content}`, query),
      vector: vectorById.get(row.id) ?? 0,
    })),
    limit
  );
}

export async function searchMemoryFilesHybrid(
  userId: string,
  query: string,
  limit = 10
) {
  const chunks = await db
    .select({
      content: memoryFileChunk.content,
      fileId: memoryFileChunk.fileId,
      id: memoryFileChunk.id,
    })
    .from(memoryFileChunk)
    .where(eq(memoryFileChunk.userId, userId));
  if (chunks.length === 0) {
    return [];
  }
  const embedding = await embedOne(query);
  let vectorById = new Map<string, number>();
  if (embedding) {
    try {
      const ranked = await db
        .select({
          id: memoryFileChunk.id,
          score: sql<number>`1 - (${memoryFileChunk.embedding} <=> ${vectorLiteral(embedding)}::vector)`,
        })
        .from(memoryFileChunk)
        .where(
          and(
            eq(memoryFileChunk.userId, userId),
            isNotNull(memoryFileChunk.embedding)
          )
        );
      vectorById = new Map(
        ranked.map((row) => [row.id, Number(row.score) || 0])
      );
    } catch {
      vectorById = new Map();
    }
  }
  const ranked = rankHybrid(
    chunks.map((chunk) => ({
      item: chunk,
      keyword: keywordScore(chunk.content, query),
      vector: vectorById.get(chunk.id) ?? 0,
    })),
    limit
  );
  return ranked;
}
