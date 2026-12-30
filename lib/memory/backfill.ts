import "server-only";

import { and, eq, isNull, or, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  agentMemoryFile,
  businessMemory,
  knowledgeEntry,
  memoryFileChunk,
} from "@/lib/db/schema";
import {
  indexBusinessMemory,
  indexKnowledgeEntry,
  indexMemoryFile,
} from "@/lib/memory/index-write";
import { forEachSeq } from "@/lib/memory/seq";

const BATCH = 12;

export async function backfillMemoryEmbeddings(): Promise<{
  remaining: number;
  wrote: number;
}> {
  let wrote = 0;
  const memories = await db
    .select({
      content: businessMemory.content,
      id: businessMemory.id,
      userId: businessMemory.userId,
    })
    .from(businessMemory)
    .where(
      or(isNull(businessMemory.embedding), isNull(businessMemory.contentHash))
    )
    .limit(BATCH);
  await forEachSeq(memories, async (row) => {
    await indexBusinessMemory(row);
    wrote += 1;
  });

  const knowledge = await db
    .select({
      content: knowledgeEntry.content,
      id: knowledgeEntry.id,
      title: knowledgeEntry.title,
      userId: knowledgeEntry.userId,
    })
    .from(knowledgeEntry)
    .where(
      or(isNull(knowledgeEntry.embedding), isNull(knowledgeEntry.contentHash))
    )
    .limit(BATCH);
  await forEachSeq(knowledge, async (row) => {
    await indexKnowledgeEntry(row);
    wrote += 1;
  });

  const files = await db
    .select({
      content: agentMemoryFile.content,
      id: agentMemoryFile.id,
      userId: agentMemoryFile.userId,
    })
    .from(agentMemoryFile)
    .limit(40);
  await forEachSeq(files, async (file) => {
    if (wrote >= BATCH * 3) {
      return;
    }
    const [chunk] = await db
      .select({ id: memoryFileChunk.id })
      .from(memoryFileChunk)
      .where(
        and(
          eq(memoryFileChunk.fileId, file.id),
          eq(memoryFileChunk.userId, file.userId)
        )
      )
      .limit(1);
    if (!chunk) {
      await indexMemoryFile({
        content: file.content,
        fileId: file.id,
        userId: file.userId,
      });
      wrote += 1;
    }
  });

  const [{ missingMemory }] = await db
    .select({
      missingMemory: sql<number>`count(*)::int`,
    })
    .from(businessMemory)
    .where(isNull(businessMemory.embedding));
  const [{ missingKnowledge }] = await db
    .select({
      missingKnowledge: sql<number>`count(*)::int`,
    })
    .from(knowledgeEntry)
    .where(isNull(knowledgeEntry.embedding));

  return {
    remaining: (missingMemory ?? 0) + (missingKnowledge ?? 0),
    wrote,
  };
}
