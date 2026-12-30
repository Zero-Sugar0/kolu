import "server-only";

import { desc, eq } from "drizzle-orm";
import type { CrossChannelSummary } from "@/lib/ai/cross-channel";
import { db } from "@/lib/db/queries";
import { chat, message } from "@/lib/db/schema";

function textFromParts(parts: unknown): string {
  if (!Array.isArray(parts)) {
    return "";
  }
  return parts
    .flatMap((part) =>
      part &&
      typeof part === "object" &&
      "text" in part &&
      typeof part.text === "string"
        ? [part.text]
        : []
    )
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
}

export async function loadRecentWork(
  userId: string
): Promise<CrossChannelSummary[]> {
  const rows = await db
    .select({
      createdAt: message.createdAt,
      parts: message.parts,
      role: message.role,
      title: chat.title,
    })
    .from(message)
    .innerJoin(chat, eq(chat.id, message.chatId))
    .where(eq(chat.userId, userId))
    .orderBy(desc(message.createdAt))
    .limit(12);

  return rows
    .flatMap((row) => {
      const summary = textFromParts(row.parts);
      if (!summary) {
        return [];
      }
      return [
        {
          channel: row.title || "chat",
          summary: `${row.role}: ${summary}`,
          when: row.createdAt.toISOString(),
        },
      ];
    })
    .reverse();
}
