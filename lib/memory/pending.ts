import "server-only";

import { isNull, or, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  agentMemoryFile,
  businessMemory,
  chat,
  knowledgeEntry,
  meeting,
  memoryExtractCursor,
  memoryFileChunk,
  message,
  voiceCall,
} from "@/lib/db/schema";

const IDLE_MS = 30 * 60 * 1000;

// Cheap existence checks so an idle hourly tick can skip embedding and
// extraction work when nothing is waiting.
export async function memoryBackfillPending(): Promise<boolean> {
  const [memory] = await db
    .select({ id: businessMemory.id })
    .from(businessMemory)
    .where(
      or(isNull(businessMemory.embedding), isNull(businessMemory.contentHash))
    )
    .limit(1);
  if (memory) {
    return true;
  }
  const [knowledge] = await db
    .select({ id: knowledgeEntry.id })
    .from(knowledgeEntry)
    .where(
      or(isNull(knowledgeEntry.embedding), isNull(knowledgeEntry.contentHash))
    )
    .limit(1);
  if (knowledge) {
    return true;
  }
  const [file] = await db
    .select({ id: agentMemoryFile.id })
    .from(agentMemoryFile)
    .where(
      sql`length(trim(${agentMemoryFile.content})) > 0
        AND NOT EXISTS (
          SELECT 1 FROM ${memoryFileChunk}
          WHERE ${memoryFileChunk.fileId} = ${agentMemoryFile.id}
        )`
    )
    .limit(1);
  return Boolean(file);
}

export async function ownerNeedsMemoryExtract(
  userId: string,
  now = new Date()
): Promise<boolean> {
  const idleBefore = new Date(now.getTime() - IDLE_MS);
  const [chatRow] = await db
    .select({ id: chat.id })
    .from(chat)
    .where(
      sql`${chat.userId} = ${userId}
        AND EXISTS (
          SELECT 1 FROM ${message}
          WHERE ${message.chatId} = ${chat.id}
        )
        AND (
          SELECT max(${message.createdAt}) FROM ${message}
          WHERE ${message.chatId} = ${chat.id}
        ) <= ${idleBefore}
        AND NOT EXISTS (
          SELECT 1 FROM ${memoryExtractCursor}
          WHERE ${memoryExtractCursor.userId} = ${userId}
            AND ${memoryExtractCursor.source} = 'chat'
            AND ${memoryExtractCursor.sourceId} = ${chat.id}::text
            AND ${memoryExtractCursor.extractedThrough} >= (
              SELECT max(${message.createdAt}) FROM ${message}
              WHERE ${message.chatId} = ${chat.id}
            )
        )`
    )
    .limit(1);
  if (chatRow) {
    return true;
  }
  const [meetingRow] = await db
    .select({ id: meeting.id })
    .from(meeting)
    .where(
      sql`${meeting.userId} = ${userId}
        AND ${meeting.endedAt} IS NOT NULL
        AND ${meeting.endedAt} <= ${idleBefore}
        AND NOT EXISTS (
          SELECT 1 FROM ${memoryExtractCursor}
          WHERE ${memoryExtractCursor.userId} = ${userId}
            AND ${memoryExtractCursor.source} = 'meeting'
            AND ${memoryExtractCursor.sourceId} = ${meeting.id}::text
            AND ${memoryExtractCursor.extractedThrough} >= ${meeting.endedAt}
        )`
    )
    .limit(1);
  if (meetingRow) {
    return true;
  }
  const [callRow] = await db
    .select({ id: voiceCall.id })
    .from(voiceCall)
    .where(
      sql`${voiceCall.userId} = ${userId}
        AND ${voiceCall.endedAt} IS NOT NULL
        AND ${voiceCall.endedAt} <= ${idleBefore}
        AND NOT EXISTS (
          SELECT 1 FROM ${memoryExtractCursor}
          WHERE ${memoryExtractCursor.userId} = ${userId}
            AND ${memoryExtractCursor.source} = 'call'
            AND ${memoryExtractCursor.sourceId} = ${voiceCall.id}::text
            AND ${memoryExtractCursor.extractedThrough} >= ${voiceCall.endedAt}
        )`
    )
    .limit(1);
  return Boolean(callRow);
}
