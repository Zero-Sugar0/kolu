import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { ownerSurfaced } from "@/lib/db/schema";
import { loadSurfacedAt, markSurfaced } from "@/lib/owner/surfaced";

// Runs only against a real database (POSTGRES_URL).
const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("markSurfaced", { skip: !hasDatabase }, () => {
  let userId: string;
  const tag = `surfaced-${Date.now()}`;

  before(async () => {
    const rows = (await db.execute(
      sql`INSERT INTO "User" (email) VALUES (${`${tag}@example.test`}) RETURNING id`
    )) as unknown as { id: string }[];
    userId = rows[0].id;
  });

  after(async () => {
    await db.delete(ownerSurfaced).where(eq(ownerSurfaced.userId, userId));
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });

  it("deduplicates keys in one batch so the upsert does not fail", async () => {
    const now = new Date("2026-12-28T12:00:00Z");
    await markSurfaced(
      userId,
      ["task:a:overdue", "task:a:overdue", "task:b:due-soon"],
      now
    );
    const found = await loadSurfacedAt(userId, [
      "task:a:overdue",
      "task:b:due-soon",
    ]);
    assert.equal(found.size, 2);
    assert.equal(found.get("task:a:overdue")?.toISOString(), now.toISOString());
  });

  it("returns without writing when every key is empty after dedupe", async () => {
    await markSurfaced(userId, [], new Date("2026-12-28T12:00:00Z"));
    const found = await loadSurfacedAt(userId, ["task:a:overdue"]);
    assert.equal(found.has("task:a:overdue"), true);
  });
});
