import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import {
  readOwnerConversation,
  searchOwnerConversations,
} from "@/lib/conversations/store";
import { db } from "@/lib/db/queries";

// Runs only against a real database (POSTGRES_URL).
const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("conversation search and read", { skip: !hasDatabase }, () => {
  let ownerId: string;
  let otherId: string;
  let chatId: string;

  before(async () => {
    const owners = (await db.execute(sql`
      INSERT INTO "User" (email) VALUES (${`conv-a-${Date.now()}@example.test`}), (${`conv-b-${Date.now()}@example.test`})
      RETURNING id
    `)) as unknown as { id: string }[];
    ownerId = owners[0].id;
    otherId = owners[1].id;
    const chats = (await db.execute(sql`
      INSERT INTO "Chat" (id, "createdAt", title, "userId", visibility)
      VALUES (gen_random_uuid(), now(), 'Supplier call', ${ownerId}, 'private')
      RETURNING id
    `)) as unknown as { id: string }[];
    chatId = chats[0].id;
    await db.execute(sql`
      INSERT INTO "Message_v2" (id, "chatId", "createdAt", parts, role, attachments) VALUES
      (gen_random_uuid(), ${chatId}, now() - interval '2 minutes', ${JSON.stringify([{ text: "We agreed a 30 day refund window for Ama.", type: "text" }])}::json, 'user', '[]'::json),
      (gen_random_uuid(), ${chatId}, now() - interval '1 minute', ${JSON.stringify(
        [
          {
            output: { text: "refund inside a tool result" },
            type: "tool-result",
          },
          { text: "Noted: 50% deposit on orders.", type: "text" },
        ]
      )}::json, 'assistant', '[]'::json)
    `);
  });

  after(async () => {
    await db.execute(
      sql`DELETE FROM "Chat" WHERE "userId" IN (${ownerId}, ${otherId})`
    );
    await db.execute(
      sql`DELETE FROM "User" WHERE id IN (${ownerId}, ${otherId})`
    );
  });

  it("finds what the owner said, with the chat and a snippet", async () => {
    const matches = await searchOwnerConversations({
      query: "refund",
      userId: ownerId,
    });
    assert.equal(matches.length, 1);
    assert.equal(matches[0].chatTitle, "Supplier call");
    assert.match(matches[0].snippet, /30 day refund window/);
  });

  it("does not match inside tool results, and treats % as a literal", async () => {
    assert.equal(
      (
        await searchOwnerConversations({
          query: "inside a tool",
          userId: ownerId,
        })
      ).length,
      0
    );
    assert.equal(
      (await searchOwnerConversations({ query: "50%", userId: ownerId }))
        .length,
      1
    );
  });

  it("never shows another owner's conversations", async () => {
    assert.equal(
      (await searchOwnerConversations({ query: "refund", userId: otherId }))
        .length,
      0
    );
    assert.equal(
      await readOwnerConversation({ chatId, userId: otherId }),
      null
    );
  });

  it("reads a chat in order, text only, for its owner", async () => {
    const result = await readOwnerConversation({ chatId, userId: ownerId });
    assert.ok(result);
    assert.deepEqual(
      result?.messages.map((m) => m.text),
      [
        "We agreed a 30 day refund window for Ama.",
        "Noted: 50% deposit on orders.",
      ]
    );
  });
});
