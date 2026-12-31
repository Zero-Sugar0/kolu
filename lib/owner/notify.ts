import "server-only";

import { and, eq, gte, sql } from "drizzle-orm";
import { resolveProactiveChatId } from "@/lib/agent-events/target";
import { postToOwnerChannel } from "@/lib/channels/owner-notify";
import { db, saveMessages } from "@/lib/db/queries";
import { ownerNotice } from "@/lib/db/schema";
import {
  noticeDedupeKey,
  noticeText,
  withinNoticeLimit,
} from "@/lib/owner/notice-rules";

export type OwnerNoticeDelivery = {
  delivered: "channel" | "chat" | "none";
  duplicate: boolean;
  limited: boolean;
};

// Sends the owner a message from the agent now. It goes to their linked channel
// when they have one, and otherwise into their latest chat. Quiet hours do not apply.
// A dedupe key claims the send first, so a retry or overlapping run cannot deliver
// the same item twice.
export async function notifyOwnerNow({
  dedupeKey,
  text,
  userId,
}: {
  dedupeKey?: string;
  text: string;
  userId: string;
}): Promise<OwnerNoticeDelivery> {
  const body = noticeText(text);
  const key = dedupeKey ? noticeDedupeKey(dedupeKey) : undefined;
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
    return { delivered: "none", duplicate: false, limited: true };
  }

  let claimedId: string | undefined;
  if (key) {
    const claimed = await db
      .insert(ownerNotice)
      .values({
        dedupeKey: key,
        delivered: "none",
        text: body,
        userId,
      })
      .onConflictDoNothing({
        target: [ownerNotice.userId, ownerNotice.dedupeKey],
      })
      .returning({ id: ownerNotice.id });
    if (claimed.length === 0) {
      return { delivered: "none", duplicate: true, limited: false };
    }
    claimedId = claimed.at(0)?.id;
  }

  try {
    let delivered: "channel" | "chat" | "none" = "none";
    if (
      await postToOwnerChannel({ scope: "owner-notify", text: body, userId })
    ) {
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

    if (claimedId) {
      await db
        .update(ownerNotice)
        .set({ delivered })
        .where(eq(ownerNotice.id, claimedId));
    } else {
      await db.insert(ownerNotice).values({ delivered, text: body, userId });
    }
    return { delivered, duplicate: false, limited: false };
  } catch (error) {
    if (claimedId) {
      await db.delete(ownerNotice).where(eq(ownerNotice.id, claimedId));
    }
    throw error;
  }
}
