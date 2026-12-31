import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { chat, message, ownerNotice, user } from "@/lib/db/schema";
import { notifyOwnerNow } from "@/lib/owner/notify";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("notifyOwnerNow dedupe", { skip: !hasDatabase }, () => {
  let userId = "";
  const tag = `notice-${Date.now()}`;

  before(async () => {
    const [created] = await db
      .insert(user)
      .values({
        email: `${tag}@example.test`,
        name: "Notice Owner",
      })
      .returning({ id: user.id });
    userId = created.id;
  });

  after(async () => {
    if (!userId) {
      return;
    }
    await db.delete(ownerNotice).where(eq(ownerNotice.userId, userId));
    const chats = await db
      .select({ id: chat.id })
      .from(chat)
      .where(eq(chat.userId, userId));
    for (const row of chats) {
      // biome-ignore lint/performance/noAwaitInLoops: each chat's messages are removed first
      await db.delete(message).where(eq(message.chatId, row.id));
    }
    await db.delete(chat).where(eq(chat.userId, userId));
    await db.delete(user).where(eq(user.id, userId));
  });

  it("delivers a keyed notice once when two runs overlap", async () => {
    const key = `check-in:${tag}`;
    const [first, second] = await Promise.all([
      notifyOwnerNow({
        dedupeKey: key,
        text: "Two overdue tasks need you.",
        userId,
      }),
      notifyOwnerNow({
        dedupeKey: key,
        text: "Two overdue tasks need you.",
        userId,
      }),
    ]);
    const delivered = [first, second].filter(
      (result) => result.delivered !== "none"
    );
    const duplicates = [first, second].filter((result) => result.duplicate);
    assert.equal(delivered.length, 1);
    assert.equal(duplicates.length, 1);
    const notices = await db
      .select()
      .from(ownerNotice)
      .where(eq(ownerNotice.userId, userId));
    assert.equal(notices.length, 1);
    assert.equal(notices.at(0)?.dedupeKey, key);
    const chats = await db
      .select({ id: chat.id })
      .from(chat)
      .where(eq(chat.userId, userId));
    const chatId = chats.at(0)?.id;
    assert.ok(chatId);
    const rows = await db
      .select()
      .from(message)
      .where(eq(message.chatId, chatId));
    assert.equal(rows.length, 1);
  });

  it("still sends a later notice that uses a different key", async () => {
    const result = await notifyOwnerNow({
      dedupeKey: `check-in:${tag}:later`,
      text: "A different item needs you.",
      userId,
    });
    assert.equal(result.duplicate, false);
    assert.equal(result.delivered, "chat");
  });
});
