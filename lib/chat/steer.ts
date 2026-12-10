import "server-only";

import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { db, getChatById } from "@/lib/db/queries";
import { chatSteer, message } from "@/lib/db/schema";

// Messages sent while the agent is answering. A message is queued here, then taken
// in by the reply at its next model step, which saves it to the chat. A message
// the reply never reached is taken by the app once the reply ends and sent as the
// next message. Each message is taken once.
export const STEER_MAX_CHARS = 4000;

export type SteerRow = { id: string; text: string };

export async function queueSteer({
  chatId,
  text,
  userId,
}: {
  chatId: string;
  text: string;
  userId: string;
}): Promise<string> {
  const chat = await getChatById({ id: chatId });
  if (!chat || chat.userId !== userId) {
    throw new Error("chat not found");
  }
  const [row] = await db
    .insert(chatSteer)
    .values({ chatId, text, userId })
    .returning({ id: chatSteer.id });
  return row.id;
}

function pending(chatId: string, userId: string) {
  return and(
    eq(chatSteer.chatId, chatId),
    eq(chatSteer.userId, userId),
    isNull(chatSteer.consumedAt)
  );
}

// Called by a reply step. It saves each waiting message to the chat, then marks it
// taken. Saving first and skipping saved rows makes a retried step safe.
export async function takeSteers({
  chatId,
  userId,
}: {
  chatId: string;
  userId: string;
}): Promise<SteerRow[]> {
  const rows = await db
    .select({
      createdAt: chatSteer.createdAt,
      id: chatSteer.id,
      text: chatSteer.text,
    })
    .from(chatSteer)
    .where(pending(chatId, userId))
    .orderBy(asc(chatSteer.createdAt));
  if (rows.length === 0) {
    return [];
  }
  await db
    .insert(message)
    .values(
      rows.map((row) => ({
        attachments: [],
        chatId,
        createdAt: row.createdAt,
        id: row.id,
        parts: [{ text: row.text, type: "text" }],
        role: "user",
      }))
    )
    .onConflictDoNothing();
  await db
    .update(chatSteer)
    .set({ consumedAt: new Date() })
    .where(
      inArray(
        chatSteer.id,
        rows.map((row) => row.id)
      )
    );
  return rows.map(({ id, text }) => ({ id, text }));
}

// Called by the app when a reply has ended. Takes the messages the reply did not
// reach. They are not saved to the chat: the app sends them as the next message.
export async function takeLeftovers({
  chatId,
  userId,
}: {
  chatId: string;
  userId: string;
}): Promise<SteerRow[]> {
  const rows = await db
    .update(chatSteer)
    .set({ consumedAt: new Date() })
    .where(pending(chatId, userId))
    .returning({
      createdAt: chatSteer.createdAt,
      id: chatSteer.id,
      text: chatSteer.text,
    });
  return rows
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .map(({ id, text }) => ({ id, text }));
}
