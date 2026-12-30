import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq, sql } from "drizzle-orm";
import { saveMemory } from "@/lib/business/store";
import { db } from "@/lib/db/queries";
import { businessMemory, memoryExtractCursor, user } from "@/lib/db/schema";
import {
  applyExtractedFacts,
  ownersForMemoryExtract,
} from "@/lib/memory/extract";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("automatic fact extraction writes", { skip: !hasDatabase }, () => {
  let userId: string;

  before(async () => {
    const rows = (await db.execute(
      sql`INSERT INTO "User" (email) VALUES (${`extract-${Date.now()}@example.test`}) RETURNING id`
    )) as unknown as { id: string }[];
    userId = rows[0].id;
  });

  after(async () => {
    await db.delete(businessMemory).where(eq(businessMemory.userId, userId));
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });

  it("does not overwrite an owner- or agent-written fact", async () => {
    await saveMemory({
      content: "Owner set Friday hours",
      key: "hours",
      userId,
    });
    const result = await applyExtractedFacts({
      facts: [
        {
          content: "Extracted Monday hours",
          key: "Hours",
          kind: "fact",
        },
      ],
      source: "chat",
      sourceId: "chat-1",
      userId,
    });
    assert.equal(result.wrote, 0);
    const [row] = await db
      .select()
      .from(businessMemory)
      .where(eq(businessMemory.userId, userId));
    assert.equal(row?.content, "Owner set Friday hours");
    assert.equal(row?.autoSaved, false);
  });

  it("refreshes a fact that extraction wrote earlier", async () => {
    await saveMemory({
      autoSaved: true,
      content: "Old extracted preference",
      key: "call-time",
      source: "chat",
      sourceId: "chat-old",
      userId,
    });
    const result = await applyExtractedFacts({
      facts: [
        {
          content: "Prefers morning calls",
          key: "call-time",
          kind: "preference",
        },
      ],
      source: "chat",
      sourceId: "chat-2",
      userId,
    });
    assert.equal(result.wrote, 1);
    const [row] = await db
      .select()
      .from(businessMemory)
      .where(
        sql`${businessMemory.userId} = ${userId} AND ${businessMemory.key} = ${"call-time"}`
      );
    assert.equal(row?.content, "Prefers morning calls");
    assert.equal(row?.autoSaved, true);
  });
});

describe("memory extract owner page", { skip: !hasDatabase }, () => {
  const ids: string[] = [];

  before(async () => {
    const created = await Promise.all(
      ["never", "older", "newer"].map(async (label) => {
        const rows = (await db.execute(
          sql`INSERT INTO "User" (email, "autoMemoryEnabled") VALUES (${`extract-page-${label}-${Date.now()}@example.test`}, true) RETURNING id`
        )) as unknown as { id: string }[];
        return rows[0].id;
      })
    );
    ids.push(...created);
    await db.insert(memoryExtractCursor).values({
      extractedThrough: new Date("2026-01-01T00:00:00.000Z"),
      source: "chat",
      sourceId: "older-chat",
      userId: ids[1],
    });
    await db.insert(memoryExtractCursor).values({
      extractedThrough: new Date("2026-12-01T00:00:00.000Z"),
      source: "chat",
      sourceId: "newer-chat",
      userId: ids[2],
    });
  });

  after(async () => {
    await Promise.all(
      ids.map((id) => db.execute(sql`DELETE FROM "User" WHERE id = ${id}`))
    );
  });

  it("returns never-extracted owners before recently extracted ones", async () => {
    const page = await ownersForMemoryExtract(50);
    const never = page.indexOf(ids[0]);
    const older = page.indexOf(ids[1]);
    const newer = page.indexOf(ids[2]);
    assert.ok(never >= 0);
    assert.ok(older >= 0);
    assert.ok(newer >= 0);
    assert.ok(never < older);
    assert.ok(older < newer);
  });

  it("skips owners who turned automatic memory off", async () => {
    await db
      .update(user)
      .set({ autoMemoryEnabled: false })
      .where(eq(user.id, ids[0]));
    const page = await ownersForMemoryExtract(50);
    assert.equal(page.includes(ids[0]), false);
  });
});
