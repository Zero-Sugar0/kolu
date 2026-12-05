import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq, sql } from "drizzle-orm";
import {
  deleteLinkedMessage,
  findChannelMessageLink,
  linkChannelMessage,
  recordReactionFeedback,
  replaceLinkedUserText,
} from "@/lib/channels/messages";
import { db, deleteChatById } from "@/lib/db/queries";
import { message, vote } from "@/lib/db/schema";

// Runs only against a real database (POSTGRES_URL). Covers reactions, edits and
// deletions on the platform acting on the matching Kolu message.
const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("channel message links", { skip: !hasDatabase }, () => {
  const tag = `links-${Date.now()}`;
  let userId: string;
  let chatId: string;
  let userMessageId: string;
  let assistantMessageId: string;

  before(async () => {
    const users = (await db.execute(
      sql`INSERT INTO "User" (email) VALUES (${`${tag}@example.test`}) RETURNING id`
    )) as unknown as { id: string }[];
    userId = users[0].id;
    const chats = (await db.execute(
      sql`INSERT INTO "Chat" (title, "userId", "createdAt", visibility) VALUES ('links', ${userId}, now(), 'private') RETURNING id`
    )) as unknown as { id: string }[];
    chatId = chats[0].id;
    userMessageId = crypto.randomUUID();
    assistantMessageId = crypto.randomUUID();
    await db.insert(message).values([
      {
        attachments: [],
        chatId,
        createdAt: new Date(),
        id: userMessageId,
        parts: [{ text: "first", type: "text" }],
        role: "user",
      },
      {
        attachments: [],
        chatId,
        createdAt: new Date(),
        id: assistantMessageId,
        parts: [{ text: "reply", type: "text" }],
        role: "assistant",
      },
    ]);
  });

  after(async () => {
    await deleteChatById({ id: chatId });
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });

  it("links a platform message to its Kolu message, once", async () => {
    await linkChannelMessage({
      externalMessageId: `${tag}-in`,
      externalThreadId: "photon:sp:ag:direct",
      messageId: userMessageId,
      provider: "imessage",
    });
    // A second link for the same platform message is ignored, not an error.
    await linkChannelMessage({
      externalMessageId: `${tag}-in`,
      externalThreadId: "photon:sp:ag:direct",
      messageId: userMessageId,
      provider: "imessage",
    });
    const found = await findChannelMessageLink({
      externalMessageId: `${tag}-in`,
      provider: "imessage",
    });
    assert.equal(found?.messageId, userMessageId);
    assert.equal(found?.role, "user");
  });

  it("records a thumbs up on an agent reply as a vote", async () => {
    await linkChannelMessage({
      externalMessageId: `${tag}-out`,
      externalThreadId: "telegram:1",
      messageId: assistantMessageId,
      provider: "telegram",
    });
    const link = await findChannelMessageLink({
      externalMessageId: `${tag}-out`,
      provider: "telegram",
    });
    assert.equal(link?.role, "assistant");
    await recordReactionFeedback({
      chatId,
      kind: "up",
      messageId: assistantMessageId,
    });
    const votes = await db
      .select()
      .from(vote)
      .where(eq(vote.messageId, assistantMessageId));
    assert.equal(votes.length, 1);
    assert.equal(votes[0].isUpvoted, true);
  });

  it("applies an edit to the user's message text", async () => {
    await replaceLinkedUserText({
      messageId: userMessageId,
      text: "corrected",
    });
    const [row] = await db
      .select()
      .from(message)
      .where(eq(message.id, userMessageId));
    assert.deepEqual(row.parts, [{ text: "corrected", type: "text" }]);
  });

  it("removes the user's message when it is deleted on the platform", async () => {
    await deleteLinkedMessage(userMessageId);
    const rows = await db
      .select()
      .from(message)
      .where(eq(message.id, userMessageId));
    assert.equal(rows.length, 0);
    const link = await findChannelMessageLink({
      externalMessageId: `${tag}-in`,
      provider: "imessage",
    });
    assert.equal(link, null);
  });
});
