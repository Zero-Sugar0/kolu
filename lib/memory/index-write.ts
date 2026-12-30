import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  agentMemoryFile,
  businessMemory,
  knowledgeEntry,
  memoryFileChunk,
} from "@/lib/db/schema";
import { chunkMemoryText } from "@/lib/memory/chunk";
import { embedOne, embedTexts } from "@/lib/memory/embed";
import { contentHash } from "@/lib/memory/hash";

export async function indexBusinessMemory(input: {
  content: string;
  id: string;
  userId: string;
}): Promise<void> {
  const hash = contentHash(input.content);
  const [row] = await db
    .select({ contentHash: businessMemory.contentHash })
    .from(businessMemory)
    .where(
      and(
        eq(businessMemory.id, input.id),
        eq(businessMemory.userId, input.userId)
      )
    )
    .limit(1);
  if (row?.contentHash === hash) {
    return;
  }
  const embedding = await embedOne(input.content);
  await db
    .update(businessMemory)
    .set({
      contentHash: hash,
      ...(embedding ? { embedding } : {}),
    })
    .where(
      and(
        eq(businessMemory.id, input.id),
        eq(businessMemory.userId, input.userId)
      )
    );
}

export async function indexKnowledgeEntry(input: {
  content: string;
  id: string;
  title: string;
  userId: string;
}): Promise<void> {
  const text = `${input.title}\n${input.content}`;
  const hash = contentHash(text);
  const [row] = await db
    .select({ contentHash: knowledgeEntry.contentHash })
    .from(knowledgeEntry)
    .where(
      and(
        eq(knowledgeEntry.id, input.id),
        eq(knowledgeEntry.userId, input.userId)
      )
    )
    .limit(1);
  if (row?.contentHash === hash) {
    return;
  }
  const embedding = await embedOne(text);
  await db
    .update(knowledgeEntry)
    .set({
      contentHash: hash,
      ...(embedding ? { embedding } : {}),
    })
    .where(
      and(
        eq(knowledgeEntry.id, input.id),
        eq(knowledgeEntry.userId, input.userId)
      )
    );
}

export async function indexMemoryFile(input: {
  content: string;
  fileId: string;
  userId: string;
}): Promise<void> {
  const chunks = chunkMemoryText(input.content);
  const existing = await db
    .select()
    .from(memoryFileChunk)
    .where(
      and(
        eq(memoryFileChunk.fileId, input.fileId),
        eq(memoryFileChunk.userId, input.userId)
      )
    );
  const same =
    existing.length === chunks.length &&
    existing.every(
      (row, index) => row.contentHash === contentHash(chunks[index] ?? "")
    );
  if (same) {
    return;
  }
  await db
    .delete(memoryFileChunk)
    .where(
      and(
        eq(memoryFileChunk.fileId, input.fileId),
        eq(memoryFileChunk.userId, input.userId)
      )
    );
  if (chunks.length === 0) {
    return;
  }
  const hashes = chunks.map((chunk) => contentHash(chunk));
  const embeddings = await embedTexts(chunks);
  await db.insert(memoryFileChunk).values(
    chunks.map((chunk, index) => ({
      chunkIndex: index,
      content: chunk,
      contentHash: hashes[index] ?? contentHash(chunk),
      embedding: embeddings?.[index],
      fileId: input.fileId,
      userId: input.userId,
    }))
  );
}

export async function indexMemoryFileByName(userId: string, name: string) {
  const [file] = await db
    .select()
    .from(agentMemoryFile)
    .where(
      and(eq(agentMemoryFile.userId, userId), eq(agentMemoryFile.name, name))
    )
    .limit(1);
  if (!file) {
    return;
  }
  await indexMemoryFile({
    content: file.content,
    fileId: file.id,
    userId,
  });
}
