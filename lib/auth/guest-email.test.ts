import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import { guestRegex } from "@/lib/constants";
import { createGuestUser, db } from "@/lib/db/queries";
import { nextGuestEmail } from "./guest-email";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("guest email generation", () => {
  it("builds a collision-proof guest address that guest detection still matches", () => {
    const emails = Array.from({ length: 200 }, () => nextGuestEmail());
    for (const email of emails) {
      assert.match(email, guestRegex);
      assert.equal(email.startsWith("guest-"), true);
    }
    assert.equal(new Set(emails).size, 200);
  });

  it("still recognises historical guest-<digits> addresses and rewritten extras", () => {
    assert.equal(guestRegex.test("guest-1798077538669"), true);
    assert.equal(guestRegex.test("guest-1798077538669123456"), true);
    assert.equal(
      guestRegex.test(
        "guest-1798077538669-8a7eda7b-5b90-4f88-82fd-c8c5cdd78f4e"
      ),
      true
    );
    assert.equal(
      guestRegex.test("guest-aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee"),
      true
    );
    assert.equal(guestRegex.test("ada@example.test"), false);
  });
});

describe("guest account creation", { skip: !hasDatabase }, () => {
  const createdIds: string[] = [];

  after(async () => {
    if (createdIds.length === 0) {
      return;
    }
    await db.execute(
      sql`DELETE FROM "User" WHERE id IN (${sql.join(
        createdIds.map((id) => sql`${id}::uuid`),
        sql`, `
      )})`
    );
  });

  it("creates concurrent guests with unique emails", async () => {
    const created = await Promise.all(
      Array.from({ length: 12 }, () => createGuestUser())
    );
    const emails = created.map(([row]) => {
      assert.ok(row);
      createdIds.push(row.id);
      assert.match(row.email, guestRegex);
      return row.email;
    });
    assert.equal(new Set(emails).size, emails.length);
  });
});
