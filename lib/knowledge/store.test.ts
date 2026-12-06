import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import {
  applyKnowledgeProposal,
  createKnowledge,
  deleteKnowledge,
  getKnowledge,
  searchKnowledge,
  updateKnowledge,
} from "@/lib/knowledge/store";

// Runs only against a real database (POSTGRES_URL).
const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("knowledge store", { skip: !hasDatabase }, () => {
  const tag = `kb-${Date.now()}`;
  let userId: string;

  before(async () => {
    const rows = (await db.execute(
      sql`INSERT INTO "User" (email) VALUES (${`${tag}@example.test`}) RETURNING id`
    )) as unknown as { id: string }[];
    userId = rows[0].id;
  });

  after(async () => {
    await db.execute(
      sql`DELETE FROM "KnowledgeEntry" WHERE "userId" = ${userId}`
    );
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });

  it("creates, reads and searches an entry", async () => {
    const entry = await createKnowledge(userId, {
      content: "Returns within 30 days with a receipt.",
      tags: ["Returns"],
      title: "Refund policy",
    });
    assert.equal(
      (await getKnowledge(userId, entry.id))?.title,
      "Refund policy"
    );
    const hits = await searchKnowledge(userId, "what is the refund policy?");
    assert.equal(hits[0]?.id, entry.id);
  });

  it("never shows one owner's entries to another", async () => {
    const other = await createKnowledge(userId, {
      content: "Secret hours.",
      title: "Hours",
    });
    assert.equal(
      await getKnowledge("00000000-0000-0000-0000-000000000000", other.id),
      null
    );
    assert.equal(
      await deleteKnowledge("00000000-0000-0000-0000-000000000000", other.id),
      false
    );
  });

  it("applies an approved proposal to an existing entry, and adds a new one", async () => {
    const entry = await createKnowledge(userId, {
      content: "Open 9 to 5.",
      title: "Hours",
    });
    await applyKnowledgeProposal(userId, {
      content: "Open 8 to 6.",
      entryId: entry.id,
      tags: ["hours"],
      title: "Hours",
    });
    const updated = await getKnowledge(userId, entry.id);
    assert.equal(updated?.content, "Open 8 to 6.");
    assert.equal(updated?.source, "approved");
    await applyKnowledgeProposal(userId, {
      content: "We ship nationwide.",
      entryId: null,
      tags: [],
      title: "Shipping",
    });
    assert.ok((await searchKnowledge(userId, "shipping")).length >= 1);
  });

  it("keeps an update to a missing entry from creating anything", async () => {
    assert.equal(
      await updateKnowledge(userId, "00000000-0000-0000-0000-000000000000", {
        content: "x",
        title: "y",
      }),
      null
    );
  });
});
