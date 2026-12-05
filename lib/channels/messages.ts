import "server-only";

import { and, eq } from "drizzle-orm";
import type { ChannelProvider } from "@/lib/channels/providers";
import { db, voteMessage } from "@/lib/db/queries";
import { channelMessageLink, message, vote } from "@/lib/db/schema";

// Keeps the link between a platform message and the Kolu message it became.
// Reactions, edits and deletions on the platform act on the linked message.

export async function linkChannelMessage(input: {
  externalMessageId: string;
  externalThreadId: string;
  messageId: string;
  provider: ChannelProvider;
}): Promise<void> {
  await db
    .insert(channelMessageLink)
    .values(input)
    .onConflictDoNothing({
      target: [
        channelMessageLink.provider,
        channelMessageLink.externalMessageId,
      ],
    });
}

export async function findChannelMessageLink(input: {
  externalMessageId: string;
  provider: ChannelProvider;
}) {
  const [row] = await db
    .select({
      chatId: message.chatId,
      messageId: message.id,
      role: message.role,
    })
    .from(channelMessageLink)
    .innerJoin(message, eq(message.id, channelMessageLink.messageId))
    .where(
      and(
        eq(channelMessageLink.provider, input.provider),
        eq(channelMessageLink.externalMessageId, input.externalMessageId)
      )
    )
    .limit(1);
  return row ?? null;
}

// A thumbs up or down on an agent reply becomes the same vote the web app records.
export async function recordReactionFeedback(input: {
  chatId: string;
  messageId: string;
  kind: "up" | "down";
}): Promise<void> {
  await voteMessage({
    chatId: input.chatId,
    messageId: input.messageId,
    type: input.kind,
  });
}

// A reaction removed from a reply clears the vote, so the web app matches the channel.
export async function clearReactionFeedback(input: {
  chatId: string;
  messageId: string;
}): Promise<void> {
  await db
    .delete(vote)
    .where(
      and(eq(vote.chatId, input.chatId), eq(vote.messageId, input.messageId))
    );
}

// An edit on the platform replaces the text of the user's message in Kolu.
// The agent does not answer again: an edit is a correction, not a new request.
export async function replaceLinkedUserText(input: {
  messageId: string;
  text: string;
}): Promise<void> {
  await db
    .update(message)
    .set({ parts: [{ text: input.text, type: "text" }] })
    .where(eq(message.id, input.messageId));
}

// A deletion on the platform removes the user's message from Kolu. Votes refer
// to the message without cascading, so they go first. The link cascades.
export async function deleteLinkedMessage(messageId: string): Promise<void> {
  await db.delete(vote).where(eq(vote.messageId, messageId));
  await db.delete(message).where(eq(message.id, messageId));
}
