import "server-only";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  agentMemoryFile,
  businessMemory,
  chat,
  knowledgeEntry,
  message,
  usageEvent,
  user,
} from "@/lib/db/schema";

// Everything Yed holds about one owner, as plain data. Passwords, tokens and
// connection secrets are never included.
export async function buildAccountExport(userId: string) {
  const [profile] = await db
    .select({
      createdAt: user.createdAt,
      email: user.email,
      id: user.id,
      name: user.name,
      timeZone: user.timeZone,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);

  const chats = await db
    .select({
      createdAt: chat.createdAt,
      id: chat.id,
      title: chat.title,
      visibility: chat.visibility,
    })
    .from(chat)
    .where(eq(chat.userId, userId));

  const chatIds = chats.map((row) => row.id);
  const messages =
    chatIds.length === 0
      ? []
      : await db
          .select({
            chatId: message.chatId,
            createdAt: message.createdAt,
            parts: message.parts,
            role: message.role,
          })
          .from(message)
          .where(inArray(message.chatId, chatIds))
          .orderBy(message.createdAt);

  const knowledge = await db
    .select({
      content: knowledgeEntry.content,
      createdAt: knowledgeEntry.createdAt,
      source: knowledgeEntry.source,
      tags: knowledgeEntry.tags,
      title: knowledgeEntry.title,
      updatedAt: knowledgeEntry.updatedAt,
    })
    .from(knowledgeEntry)
    .where(eq(knowledgeEntry.userId, userId));

  const memory = await db
    .select({
      autoSaved: businessMemory.autoSaved,
      content: businessMemory.content,
      key: businessMemory.key,
      kind: businessMemory.kind,
      source: businessMemory.source,
      updatedAt: businessMemory.updatedAt,
    })
    .from(businessMemory)
    .where(eq(businessMemory.userId, userId));

  const memoryFiles = await db
    .select({
      content: agentMemoryFile.content,
      description: agentMemoryFile.description,
      name: agentMemoryFile.name,
      updatedAt: agentMemoryFile.updatedAt,
    })
    .from(agentMemoryFile)
    .where(eq(agentMemoryFile.userId, userId));

  const usage = await db
    .select({
      costUsd: usageEvent.costUsd,
      createdAt: usageEvent.createdAt,
      kind: usageEvent.kind,
      quantity: usageEvent.quantity,
    })
    .from(usageEvent)
    .where(eq(usageEvent.userId, userId));

  return {
    chats: chats.map((row) => ({
      ...row,
      messages: messages
        .filter((m) => m.chatId === row.id)
        .map(({ chatId: _, ...m }) => m),
    })),
    exportedAt: new Date().toISOString(),
    knowledge,
    memory,
    memoryFiles,
    profile,
    usage,
  };
}
