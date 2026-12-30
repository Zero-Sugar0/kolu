import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import { buildAccountExport } from "@/lib/account/export";
import { writeMemoryFile } from "@/lib/business/memory-files";
import { saveMemory } from "@/lib/business/store";
import { db } from "@/lib/db/queries";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("account export", { skip: !hasDatabase }, () => {
  let userId: string;

  before(async () => {
    const rows = (await db.execute(
      sql`INSERT INTO "User" (email) VALUES (${`export-${Date.now()}@example.test`}) RETURNING id`
    )) as unknown as { id: string }[];
    userId = rows[0].id;
    await saveMemory({ content: "Open Friday", key: "hours", userId });
    await writeMemoryFile({
      content: "Keep replies short.",
      mode: "replace",
      rawName: "brand-voice",
      userId,
    });
  });

  after(async () => {
    await db.execute(
      sql`DELETE FROM "BusinessMemory" WHERE "userId" = ${userId}`
    );
    await db.execute(
      sql`DELETE FROM "AgentMemoryFile" WHERE "userId" = ${userId}`
    );
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });

  it("includes business memory and memory files", async () => {
    const exported = await buildAccountExport(userId);
    assert.equal(exported.memory[0]?.key, "hours");
    assert.equal(exported.memoryFiles[0]?.name, "brand-voice");
  });
});
