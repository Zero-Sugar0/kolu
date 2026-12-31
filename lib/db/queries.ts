import "server-only";

import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  lt,
  type SQL,
  sql,
} from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import type { ArtifactKind } from "@/components/chat/artifact";
import type { VisibilityType } from "@/components/chat/visibility-selector";
import { nextGuestEmail } from "../auth/guest-email";
import { normalizeEmail } from "../auth/token-core";
import { YedError } from "../errors";
import { generateUUID } from "../utils";
import { postgresClientOptions } from "./client-options";
import {
  type Chat,
  chat,
  type DBMessage,
  document,
  message,
  type Suggestion,
  stream,
  suggestion,
  type User,
  user,
  vote,
} from "./schema";
import { isUniqueViolation } from "./unique-violation";
import { generateHashedPassword } from "./utils";

// Node's test runner waits for open sockets. postgres-js keeps idle
// connections unless idle_timeout is set, which hung CI once POSTGRES_URL
// was present for every suite. Production also closes idle sockets so Neon
// can suspend after the hourly jobs finish.
const client = postgres(
  process.env.POSTGRES_URL ?? "",
  postgresClientOptions()
);
export const db = drizzle(client);

export async function getUser(email: string): Promise<User[]> {
  try {
    const normalized = normalizeEmail(email);
    return await db
      .select()
      .from(user)
      .where(sql`lower(${user.email}) = ${normalized}`);
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

export async function getUserById(id: string): Promise<User | undefined> {
  try {
    const [found] = await db.select().from(user).where(eq(user.id, id));
    return found;
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

export async function updateUserName(id: string, name: string) {
  try {
    await db
      .update(user)
      .set({ name, updatedAt: new Date() })
      .where(eq(user.id, id));
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

export async function updateUserPassword(id: string, hashedPassword: string) {
  try {
    await db
      .update(user)
      .set({ password: hashedPassword, updatedAt: new Date() })
      .where(eq(user.id, id));
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

export async function createUser(
  email: string,
  password: string,
  name?: string
) {
  const hashedPassword = generateHashedPassword(password);
  const normalized = normalizeEmail(email);

  try {
    return await db.insert(user).values({
      email: normalized,
      name: name ?? null,
      password: hashedPassword,
    });
  } catch (error) {
    throw new YedError("bad_request:database", {
      cause: error,
    });
  }
}

const GUEST_INSERT_ATTEMPTS = 3;

async function insertGuestUser(
  password: string,
  attemptsLeft: number
): Promise<{ email: string; id: string }[]> {
  try {
    return await db
      .insert(user)
      .values({ email: nextGuestEmail(), password })
      .returning({
        email: user.email,
        id: user.id,
      });
  } catch (error) {
    if (isUniqueViolation(error) && attemptsLeft > 1) {
      return insertGuestUser(password, attemptsLeft - 1);
    }
    throw new YedError("bad_request:database", { cause: error });
  }
}

export function createGuestUser() {
  const password = generateHashedPassword(generateUUID());
  return insertGuestUser(password, GUEST_INSERT_ATTEMPTS);
}

export async function saveChat({
  id,
  userId,
  title,
  visibility,
}: {
  id: string;
  userId: string;
  title: string;
  visibility: VisibilityType;
}) {
  try {
    return await db.insert(chat).values({
      createdAt: new Date(),
      id,
      title,
      userId,
      visibility,
    });
  } catch (error) {
    throw new YedError("bad_request:database", {
      cause: error,
    });
  }
}

export async function deleteChatById({ id }: { id: string }) {
  try {
    await db.delete(vote).where(eq(vote.chatId, id));
    await db.delete(message).where(eq(message.chatId, id));
    await db.delete(stream).where(eq(stream.chatId, id));

    const [chatsDeleted] = await db
      .delete(chat)
      .where(eq(chat.id, id))
      .returning();
    return chatsDeleted;
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

export async function deleteAllChatsByUserId({ userId }: { userId: string }) {
  try {
    const userChats = await db
      .select({ id: chat.id })
      .from(chat)
      .where(eq(chat.userId, userId));

    if (userChats.length === 0) {
      return { deletedCount: 0 };
    }

    const chatIds = userChats.map((c) => c.id);

    await db.delete(vote).where(inArray(vote.chatId, chatIds));
    await db.delete(message).where(inArray(message.chatId, chatIds));
    await db.delete(stream).where(inArray(stream.chatId, chatIds));

    const deletedChats = await db
      .delete(chat)
      .where(eq(chat.userId, userId))
      .returning();

    return { deletedCount: deletedChats.length };
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

export async function getChatsByUserId({
  id,
  limit,
  startingAfter,
  endingBefore,
}: {
  id: string;
  limit: number;
  startingAfter: string | null;
  endingBefore: string | null;
}) {
  try {
    const extendedLimit = limit + 1;

    const query = (whereCondition?: SQL<unknown>) =>
      db
        .select()
        .from(chat)
        .where(
          whereCondition
            ? and(whereCondition, eq(chat.userId, id))
            : eq(chat.userId, id)
        )
        .orderBy(desc(chat.createdAt))
        .limit(extendedLimit);

    let filteredChats: Chat[] = [];

    if (startingAfter) {
      const [selectedChat] = await db
        .select()
        .from(chat)
        .where(eq(chat.id, startingAfter))
        .limit(1);

      if (!selectedChat) {
        throw new YedError(
          "not_found:database",
          `Chat with id ${startingAfter} not found`
        );
      }

      filteredChats = await query(gt(chat.createdAt, selectedChat.createdAt));
    } else if (endingBefore) {
      const [selectedChat] = await db
        .select()
        .from(chat)
        .where(eq(chat.id, endingBefore))
        .limit(1);

      if (!selectedChat) {
        throw new YedError(
          "not_found:database",
          `Chat with id ${endingBefore} not found`
        );
      }

      filteredChats = await query(lt(chat.createdAt, selectedChat.createdAt));
    } else {
      filteredChats = await query();
    }

    const hasMore = filteredChats.length > limit;

    return {
      chats: hasMore ? filteredChats.slice(0, limit) : filteredChats,
      hasMore,
    };
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

export async function getChatById({ id }: { id: string }) {
  try {
    const [selectedChat] = await db.select().from(chat).where(eq(chat.id, id));
    if (!selectedChat) {
      return null;
    }

    return selectedChat;
  } catch (error) {
    throw new YedError("bad_request:database", {
      cause: error,
    });
  }
}

export async function saveMessages({ messages }: { messages: DBMessage[] }) {
  try {
    return await db.insert(message).values(messages);
  } catch (error) {
    throw new YedError("bad_request:database", {
      cause: error,
    });
  }
}

export async function updateMessage({
  id,
  parts,
}: {
  id: string;
  parts: DBMessage["parts"];
}) {
  try {
    return await db.update(message).set({ parts }).where(eq(message.id, id));
  } catch (error) {
    throw new YedError("bad_request:database", {
      cause: error,
    });
  }
}

export async function upsertMessage({
  message: messageToSave,
}: {
  message: DBMessage;
}) {
  try {
    return await db
      .insert(message)
      .values(messageToSave)
      .onConflictDoUpdate({
        set: {
          attachments: messageToSave.attachments,
          chatId: messageToSave.chatId,
          parts: messageToSave.parts,
          role: messageToSave.role,
        },
        target: message.id,
      });
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

export async function getMessagesByChatId({ id }: { id: string }) {
  try {
    return await db
      .select()
      .from(message)
      .where(eq(message.chatId, id))
      .orderBy(asc(message.createdAt));
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

export async function voteMessage({
  chatId,
  messageId,
  type,
}: {
  chatId: string;
  messageId: string;
  type: "up" | "down";
}) {
  try {
    const [existingVote] = await db
      .select()
      .from(vote)
      .where(and(eq(vote.messageId, messageId), eq(vote.chatId, chatId)));

    if (existingVote) {
      return await db
        .update(vote)
        .set({ isUpvoted: type === "up" })
        .where(and(eq(vote.messageId, messageId), eq(vote.chatId, chatId)));
    }
    return await db.insert(vote).values({
      chatId,
      isUpvoted: type === "up",
      messageId,
    });
  } catch (error) {
    throw new YedError("bad_request:database", {
      cause: error,
    });
  }
}

export async function getVotesByChatId({ id }: { id: string }) {
  try {
    return await db.select().from(vote).where(eq(vote.chatId, id));
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

export async function saveDocument({
  id,
  title,
  kind,
  content,
  userId,
}: {
  id: string;
  title: string;
  kind: ArtifactKind;
  content: string;
  userId: string;
}) {
  try {
    return await db
      .insert(document)
      .values({
        content,
        createdAt: new Date(),
        id,
        kind,
        title,
        userId,
      })
      .returning();
  } catch (error) {
    throw new YedError("bad_request:database", {
      cause: error,
    });
  }
}

export async function updateDocumentContent({
  id,
  content,
}: {
  id: string;
  content: string;
}) {
  try {
    const docs = await db
      .select()
      .from(document)
      .where(eq(document.id, id))
      .orderBy(desc(document.createdAt))
      .limit(1);

    const [latest] = docs;
    if (!latest) {
      throw new YedError("not_found:database", "Document not found");
    }

    return await db
      .update(document)
      .set({ content })
      .where(and(eq(document.id, id), eq(document.createdAt, latest.createdAt)))
      .returning();
  } catch (error) {
    if (error instanceof YedError) {
      throw error;
    }
    throw new YedError("bad_request:database", {
      cause: error,
    });
  }
}

export async function getDocumentsById({ id }: { id: string }) {
  try {
    const documents = await db
      .select()
      .from(document)
      .where(eq(document.id, id))
      .orderBy(asc(document.createdAt));

    return documents;
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

export async function getDocumentById({ id }: { id: string }) {
  try {
    const [selectedDocument] = await db
      .select()
      .from(document)
      .where(eq(document.id, id))
      .orderBy(desc(document.createdAt));

    return selectedDocument;
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

export async function deleteDocumentsByIdAfterTimestamp({
  id,
  timestamp,
}: {
  id: string;
  timestamp: Date;
}) {
  try {
    await db
      .delete(suggestion)
      .where(
        and(
          eq(suggestion.documentId, id),
          gt(suggestion.documentCreatedAt, timestamp)
        )
      );

    return await db
      .delete(document)
      .where(and(eq(document.id, id), gt(document.createdAt, timestamp)))
      .returning();
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

export async function saveSuggestions({
  suggestions,
}: {
  suggestions: Suggestion[];
}) {
  try {
    return await db.insert(suggestion).values(suggestions);
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

export async function getSuggestionsByDocumentId({
  documentId,
}: {
  documentId: string;
}) {
  try {
    return await db
      .select()
      .from(suggestion)
      .where(eq(suggestion.documentId, documentId));
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

export async function getMessageById({ id }: { id: string }) {
  try {
    return await db.select().from(message).where(eq(message.id, id));
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

export async function deleteMessagesByChatIdAfterTimestamp({
  chatId,
  timestamp,
}: {
  chatId: string;
  timestamp: Date;
}) {
  try {
    const messagesToDelete = await db
      .select({ id: message.id })
      .from(message)
      .where(
        and(eq(message.chatId, chatId), gte(message.createdAt, timestamp))
      );

    const messageIds = messagesToDelete.map(
      (currentMessage) => currentMessage.id
    );

    if (messageIds.length > 0) {
      await db
        .delete(vote)
        .where(
          and(eq(vote.chatId, chatId), inArray(vote.messageId, messageIds))
        );

      return await db
        .delete(message)
        .where(
          and(eq(message.chatId, chatId), inArray(message.id, messageIds))
        );
    }
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

export async function updateChatVisibilityById({
  chatId,
  visibility,
}: {
  chatId: string;
  visibility: "private" | "public";
}) {
  try {
    return await db.update(chat).set({ visibility }).where(eq(chat.id, chatId));
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

export async function updateChatTitleById({
  chatId,
  title,
}: {
  chatId: string;
  title: string;
}) {
  try {
    return await db.update(chat).set({ title }).where(eq(chat.id, chatId));
  } catch {
    // Best effort title update.
  }
}

export async function getMessageCountByUserId({
  id,
  differenceInHours,
}: {
  id: string;
  differenceInHours: number;
}) {
  try {
    const cutoffTime = new Date(
      Date.now() - differenceInHours * 60 * 60 * 1000
    );

    const [stats] = await db
      .select({ count: count(message.id) })
      .from(message)
      .innerJoin(chat, eq(message.chatId, chat.id))
      .where(
        and(
          eq(chat.userId, id),
          gte(message.createdAt, cutoffTime),
          eq(message.role, "user")
        )
      )
      .execute();

    return stats?.count ?? 0;
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

export async function createStreamId({
  streamId,
  chatId,
  runId,
}: {
  streamId: string;
  chatId: string;
  runId?: string;
}) {
  try {
    await db.insert(stream).values({
      chatId,
      createdAt: new Date(),
      id: streamId,
      runId: runId ?? null,
    });
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

// The newest stream of a chat. runId is set when it belongs to a durable run.
export async function getLatestStream({ chatId }: { chatId: string }) {
  try {
    const [latest] = await db
      .select({ id: stream.id, runId: stream.runId })
      .from(stream)
      .where(eq(stream.chatId, chatId))
      .orderBy(desc(stream.createdAt))
      .limit(1)
      .execute();
    return latest;
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

export async function getStreamIdsByChatId({ chatId }: { chatId: string }) {
  try {
    const streamIds = await db
      .select({ id: stream.id })
      .from(stream)
      .where(eq(stream.chatId, chatId))
      .orderBy(asc(stream.createdAt))
      .execute();

    return streamIds.map(({ id }) => id);
  } catch (error) {
    throw new YedError("bad_request:database", { cause: error });
  }
}

// Records the chat the user is working in, so proactive results go there.
export async function setLastChatId({
  userId,
  chatId,
}: {
  userId: string;
  chatId: string;
}) {
  await db
    .update(user)
    .set({ lastChatId: chatId, updatedAt: new Date() })
    .where(eq(user.id, userId));
}

export async function getLastChatId(userId: string) {
  const [row] = await db
    .select({ lastChatId: user.lastChatId })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return row?.lastChatId ?? null;
}

export async function countMessagesForChat({ id }: { id: string }) {
  const [row] = await db
    .select({ total: count() })
    .from(message)
    .where(eq(message.chatId, id));
  return row?.total ?? 0;
}
