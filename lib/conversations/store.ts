import "server-only";

import { and, desc, eq, sql } from "drizzle-orm";
import {
  clampLimit,
  escapeLikePattern,
  MAX_MESSAGE_CHARS,
  MAX_READ_MESSAGES,
  MAX_SEARCH_RESULTS,
  snippetAround,
  textOf,
} from "@/lib/conversations/text";
import { db } from "@/lib/db/queries";
import { chat, message } from "@/lib/db/schema";

// Search and read over the owner's own conversations: web chats and channel threads alike.
// Every query is limited to chats the owner owns, so one owner never sees another's.

export async function searchOwnerConversations(input: {
  limit?: number;
  query: string;
  userId: string;
}) {
  const query = input.query.trim();
  const limit = clampLimit(input.limit, MAX_SEARCH_RESULTS, MAX_SEARCH_RESULTS);
  const pattern = `%${escapeLikePattern(query)}%`;
  const rows = (await db.execute(sql`
    SELECT m.id AS "messageId", m."chatId" AS "chatId", c.title AS title,
           m.role AS role, m."createdAt" AS "createdAt", p->>'text' AS text
    FROM "Message_v2" m
    JOIN "Chat" c ON c.id = m."chatId"
    CROSS JOIN LATERAL json_array_elements(
      CASE WHEN json_typeof(m.parts) = 'array' THEN m.parts ELSE '[]'::json END
    ) AS p
    WHERE c."userId" = ${input.userId}
      AND p->>'type' = 'text'
      AND p->>'text' ILIKE ${pattern} ESCAPE '\\'
    ORDER BY m."createdAt" DESC
    LIMIT ${limit}
  `)) as unknown as {
    chatId: string;
    createdAt: Date | string;
    messageId: string;
    role: string;
    text: string;
    title: string;
  }[];
  return rows.map((row) => ({
    chatId: row.chatId,
    chatTitle: row.title,
    createdAt: new Date(row.createdAt).toISOString(),
    messageId: row.messageId,
    role: row.role,
    snippet: snippetAround(row.text, query),
  }));
}

// The most recent messages of one of the owner's chats, oldest first, text only.
export async function readOwnerConversation(input: {
  chatId: string;
  limit?: number;
  userId: string;
}) {
  const [owned] = await db
    .select({ id: chat.id, title: chat.title })
    .from(chat)
    .where(and(eq(chat.id, input.chatId), eq(chat.userId, input.userId)))
    .limit(1);
  if (!owned) {
    return null;
  }
  const limit = clampLimit(input.limit, 20, MAX_READ_MESSAGES);
  const rows = await db
    .select({
      createdAt: message.createdAt,
      parts: message.parts,
      role: message.role,
    })
    .from(message)
    .where(eq(message.chatId, owned.id))
    .orderBy(desc(message.createdAt))
    .limit(limit);
  const messages = rows
    .reverse()
    .map((row) => ({
      createdAt: new Date(row.createdAt).toISOString(),
      role: row.role,
      text: textOf(row.parts).slice(0, MAX_MESSAGE_CHARS),
    }))
    .filter((row) => row.text.length > 0);
  return { chatId: owned.id, chatTitle: owned.title, messages };
}
