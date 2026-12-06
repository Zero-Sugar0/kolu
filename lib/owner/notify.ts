import "server-only";

import { and, eq, gte, sql } from "drizzle-orm";
import { resolveProactiveChatId } from "@/lib/agent-events/target";
import { postToOwnerChannel } from "@/lib/channels/owner-notify";
import { db, saveMessages } from "@/lib/db/queries";
import { ownerNotice } from "@/lib/db/schema";
import { noticeText, withinNoticeLimit } from "@/lib/owner/notice-rules";

// Sends the owner a message from the agent now. It goes to their linked channel
// when they have one, and otherwise into their latest chat. Quiet hours do not apply.
export async function notifyOwnerNow({
  text,
  userId,
}: {
  text: string;
  userId: string;
}): Promise<{ delivered: "channel" | "chat" | "none"; limited: boolean }> {
  const body = noticeText(text);
  const [recent] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(ownerNotice)
    .where(
      and(
        eq(ownerNotice.userId, userId),
        gte(ownerNotice.createdAt, new Date(Date.now() - 60 * 60 * 1000))
      )
    );
  if (!withinNoticeLimit(recent?.count ?? 0)) {
    return { delivered: "none", limited: true };
  }

  let delivered: "channel" | "chat" | "none" = "none";
  if (await postToOwnerChannel({ scope: "owner-notify", text: body, userId })) {
    delivered = "channel";
  } else {
    const chatId = await resolveProactiveChatId(userId);
    await saveMessages({
      messages: [
        {
          attachments: [],
          chatId,
          createdAt: new Date(),
          id: crypto.randomUUID(),
          parts: [{ text: body, type: "text" }],
          role: "assistant",
        },
      ],
    });
    delivered = "chat";
  }

  await db.insert(ownerNotice).values({ delivered, text: body, userId });
  return { delivered, limited: false };
}
