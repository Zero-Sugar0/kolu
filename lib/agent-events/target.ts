import "server-only";

import {
  getChatById,
  getLastChatId,
  saveChat,
  setLastChatId,
} from "@/lib/db/queries";
import { generateUUID } from "@/lib/utils";

// The chat that proactive results go to: the one the user last sent a message
// in. A new chat is created only when the user has no chat yet. A result is
// never put in a chat the user did not own.
export async function resolveProactiveChatId(userId: string): Promise<string> {
  const lastChatId = await getLastChatId(userId);
  if (lastChatId) {
    const chat = await getChatById({ id: lastChatId });
    if (chat && chat.userId === userId) {
      return lastChatId;
    }
  }

  const chatId = generateUUID();
  await saveChat({
    id: chatId,
    title: "Kolu updates",
    userId,
    visibility: "private",
  });
  await setLastChatId({ chatId, userId });
  return chatId;
}
