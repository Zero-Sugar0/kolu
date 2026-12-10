import "server-only";

import { and, eq, isNull } from "drizzle-orm";
import { db, getChatById } from "@/lib/db/queries";
import { chatSteer } from "@/lib/db/schema";

// Messages sent while the agent is answering. Each is taken once: either the reply
// stream takes it in at its next step, or the person's app sends it as the next
// message once the reply ends.
export const STEER_MAX_CHARS = 4000;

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

// Takes every message not yet taken, oldest first. The update is atomic, so a
// message is returned to one caller only.
export async function drainSteers({
  chatId,
  userId,
}: {
  chatId: string;
  userId: string;
}): Promise<Array<{ createdAt: Date; id: string; text: string }>> {
  const rows = await db
    .update(chatSteer)
    .set({ consumedAt: new Date() })
    .where(
      and(
        eq(chatSteer.chatId, chatId),
        eq(chatSteer.userId, userId),
        isNull(chatSteer.consumedAt)
      )
    )
    .returning({
      createdAt: chatSteer.createdAt,
      id: chatSteer.id,
      text: chatSteer.text,
    });
  return rows.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
}
