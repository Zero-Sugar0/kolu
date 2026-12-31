import "server-only";

import { and, eq, isNull, or, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  agentMemoryFile,
  businessMemory,
  knowledgeEntry,
  memoryFileChunk,
} from "@/lib/db/schema";
import { embedTexts } from "@/lib/memory/embed";
import { contentHash } from "@/lib/memory/hash";
import { indexMemoryFile } from "@/lib/memory/index-write";
import { memoryBackfillPending } from "@/lib/memory/pending";
import { forEachSeq } from "@/lib/memory/seq";

const BATCH = 12;

export async function backfillMemoryEmbeddings(): Promise<{
  remaining: number;
  wrote: number;
}> {
  if (!(await memoryBackfillPending())) {
    return { remaining: 0, wrote: 0 };
  }

  let wrote = 0;
  const memories = await db
    .select({
      content: businessMemory.content,
      contentHash: businessMemory.contentHash,
      id: businessMemory.id,
      userId: businessMemory.userId,
    })
    .from(businessMemory)
    .where(
      or(isNull(businessMemory.embedding), isNull(businessMemory.contentHash))
    )
    .limit(BATCH);
  const memoryPending = memories.filter(
    (row) => row.contentHash !== contentHash(row.content)
  );
  const memoryVectors =
    memoryPending.length > 0
      ? await embedTexts(memoryPending.map((row) => row.content))
      : [];
  for (const [index, row] of memoryPending.entries()) {
    const embedding = memoryVectors?.[index];
    // biome-ignore lint/performance/noAwaitInLoops: each memory row is written after the batch embed
    await db
      .update(businessMemory)
      .set({
        contentHash: contentHash(row.content),
        ...(embedding ? { embedding } : {}),
      })
      .where(
        and(
          eq(businessMemory.id, row.id),
          eq(businessMemory.userId, row.userId)
        )
      );
    wrote += 1;
  }
  for (const row of memories) {
    if (row.contentHash === contentHash(row.content)) {
      wrote += 1;
    }
  }

  const knowledge = await db
    .select({
      content: knowledgeEntry.content,
      contentHash: knowledgeEntry.contentHash,
      id: knowledgeEntry.id,
      title: knowledgeEntry.title,
      userId: knowledgeEntry.userId,
    })
    .from(knowledgeEntry)
    .where(
      or(isNull(knowledgeEntry.embedding), isNull(knowledgeEntry.contentHash))
    )
    .limit(BATCH);
  const knowledgePending = knowledge.filter((row) => {
    const text = `${row.title}\n${row.content}`;
    return row.contentHash !== contentHash(text);
  });
  const knowledgeVectors =
    knowledgePending.length > 0
      ? await embedTexts(
          knowledgePending.map((row) => `${row.title}\n${row.content}`)
        )
      : [];
  for (const [index, row] of knowledgePending.entries()) {
    const embedding = knowledgeVectors?.[index];
    const text = `${row.title}\n${row.content}`;
    // biome-ignore lint/performance/noAwaitInLoops: each knowledge row is written after the batch embed
    await db
      .update(knowledgeEntry)
      .set({
        contentHash: contentHash(text),
        ...(embedding ? { embedding } : {}),
      })
      .where(
        and(
          eq(knowledgeEntry.id, row.id),
          eq(knowledgeEntry.userId, row.userId)
        )
      );
    wrote += 1;
  }

  const files = await db
    .select({
      content: agentMemoryFile.content,
      id: agentMemoryFile.id,
      userId: agentMemoryFile.userId,
    })
    .from(agentMemoryFile)
    .where(
      sql`length(trim(${agentMemoryFile.content})) > 0
        AND NOT EXISTS (
          SELECT 1 FROM ${memoryFileChunk}
          WHERE ${memoryFileChunk.fileId} = ${agentMemoryFile.id}
        )`
    )
    .limit(40);
  await forEachSeq(files, async (file) => {
    if (wrote >= BATCH * 3) {
      return;
    }
    await indexMemoryFile({
      content: file.content,
      fileId: file.id,
      userId: file.userId,
    });
    wrote += 1;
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
