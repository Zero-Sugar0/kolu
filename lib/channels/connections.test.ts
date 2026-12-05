import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import {
  consumeChannelLinkCode,
  issueChannelLinkCode,
} from "@/lib/channels/connections";
import { CHANNEL_LINK_MAX_ATTEMPTS } from "@/lib/channels/link-code";
import { db, deleteChatById } from "@/lib/db/queries";

// Runs only against a real database (POSTGRES_URL). Covers the path that
// silently failed in production: the ChannelLinkAttempt upsert.
const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("channel linking against the database", { skip: !hasDatabase }, () => {
  let userId: string;
  const tag = `test-${Date.now()}`;

  before(async () => {
    const rows = await db.execute<{ id: string }>(
      sql`INSERT INTO "User" (email) VALUES (${`${tag}@example.test`}) RETURNING id`
    );
    userId = (rows as unknown as { id: string }[])[0].id;
  });

  after(async () => {
    const chats = (await db.execute(
      sql`SELECT id FROM "Chat" WHERE "userId" = ${userId}`
    )) as unknown as { id: string }[];
    await db.execute(
      sql`UPDATE "User" SET "lastChatId" = NULL WHERE id = ${userId}`
    );
    await Promise.all(chats.map((chat) => deleteChatById({ id: chat.id })));
    await db.execute(
      sql`DELETE FROM "ChannelConnection" WHERE "userId" = ${userId}`
    );
    await db.execute(
      sql`DELETE FROM "ChannelLinkCode" WHERE "userId" = ${userId}`
    );
    await db.execute(
      sql`DELETE FROM "ChannelLinkAttempt" WHERE "externalTenantId" LIKE ${`${tag}%`}`
    );
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });

  it("links a valid Slack code and records the attempt", async () => {
    const tenant = `${tag}-slack`;
    const { code } = await issueChannelLinkCode(userId, "slack");
    const result = await consumeChannelLinkCode({
      code,
      externalTenantId: tenant,
      externalUserId: "U1",
      provider: "slack",
      threadId: `slack:${tenant}:`,
    });
    assert.notEqual(result.status, "invalid");
    assert.notEqual(result.status, "rate_limited");
  });

  it("rejects a code issued for a different channel", async () => {
    const tenant = `${tag}-cross`;
    const { code } = await issueChannelLinkCode(userId, "telegram");
    const result = await consumeChannelLinkCode({
      code,
      externalTenantId: tenant,
      externalUserId: "U2",
      provider: "slack",
      threadId: `slack:${tenant}:`,
    });
    assert.equal(result.status, "invalid");
  });

  it("rate limits repeated wrong codes from the same sender", async () => {
    const tenant = `${tag}-limit`;
    let last: { status: string } | undefined;
    // Sequential on purpose: each wrong code must count against the same window.
    const attempts = CHANNEL_LINK_MAX_ATTEMPTS + 1;
    for (let i = 0; i < attempts; i += 1) {
      // biome-ignore lint/performance/noAwaitInLoops: attempts must run in order
      last = await consumeChannelLinkCode({
        code: "000000000000",
        externalTenantId: tenant,
        externalUserId: "U3",
        provider: "slack",
        threadId: `slack:${tenant}:`,
      });
    }
    assert.equal(last?.status, "rate_limited");
  });
});
