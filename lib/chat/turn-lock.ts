import "server-only";

import { and, eq, isNull, lt, or } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { chat } from "@/lib/db/schema";

export const TURN_LOCK_STALE_MS = 10 * 60 * 1000;

export async function claimChatTurn(input: {
  chatId: string;
  turnId: string;
}): Promise<boolean> {
  const staleBefore = new Date(Date.now() - TURN_LOCK_STALE_MS);
  const claimed = await db
    .update(chat)
    .set({
      activeTurnId: input.turnId,
      activeTurnStartedAt: new Date(),
    })
    .where(
      and(
        eq(chat.id, input.chatId),
        or(isNull(chat.activeTurnId), lt(chat.activeTurnStartedAt, staleBefore))
      )
    )
    .returning({ id: chat.id });
  return claimed.length > 0;
}

export async function releaseChatTurn(input: {
  chatId: string;
  turnId: string;
}): Promise<void> {
  await db
    .update(chat)
    .set({
      activeTurnId: null,
      activeTurnStartedAt: null,
    })
    .where(and(eq(chat.id, input.chatId), eq(chat.activeTurnId, input.turnId)));
}
