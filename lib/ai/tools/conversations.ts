import { tool } from "ai";
import { z } from "zod";
import {
  readOwnerConversation,
  searchOwnerConversations,
} from "@/lib/conversations/store";

// Lets the agent find and re-read the owner's past conversations: web chats and channel
// threads. Read-only, and limited to the owner's own chats.

export function createConversationTools(userId: string) {
  return {
    conversationRead: tool({
      description:
        "Read the most recent messages of one of the owner's past conversations, oldest first, text only. Use it after conversationSearch, when a snippet is not enough to understand what was agreed.",
      execute: async ({ chatId, limit }) => {
        const result = await readOwnerConversation({ chatId, limit, userId });
        return result ?? { error: "No conversation has that id." };
      },
      inputSchema: z.object({
        chatId: z.string().uuid(),
        limit: z.number().int().min(1).max(40).optional(),
      }),
    }),
    conversationSearch: tool({
      description:
        "Search the owner's past conversations, across web chats and channel threads, for a word or phrase. Returns the best recent matches with a short snippet, the chat, and the date. Use it when something was said or agreed earlier and you need to find it.",
      execute: async ({ limit, query }) => {
        const matches = await searchOwnerConversations({
          limit,
          query,
          userId,
        });
        return { matches, query };
      },
      inputSchema: z.object({
        limit: z.number().int().min(1).max(8).optional(),
        query: z.string().trim().min(2).max(200),
      }),
    }),
  };
}
