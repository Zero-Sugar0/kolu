import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import {
  addLeads,
  createAutopilot,
  leadsForCycle,
  recordTouch,
} from "@/lib/autopilot/store";
import { db } from "@/lib/db/queries";

// Runs only against a real database (POSTGRES_URL).
const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("autopilot store", { skip: !hasDatabase }, () => {
  let userId: string;
  let autopilotId: string;

  before(async () => {
    const rows = (await db.execute(
      sql`INSERT INTO "User" (email) VALUES (${`ap-${Date.now()}@example.test`}) RETURNING id`
    )) as unknown as { id: string }[];
    userId = rows[0].id;
    autopilotId = await createAutopilot(userId, {
      channels: ["email"],
      deadline: null,
      goal: "Find 3 leads",
      kind: "leads",
      name: "Leads",
      profile: { titles: ["Head of Growth"] },
      target: 3,
    });
  });

  after(async () => {
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });

  it("does not add the same lead twice", async () => {
    const first = await addLeads(userId, autopilotId, [
      { email: "sam@acme.com", name: "Sam", source: "search" },
    ]);
    assert.equal(first.added, 1);
    const again = await addLeads(userId, autopilotId, [
      { email: "SAM@acme.com", name: "Sam", source: "search" },
    ]);
    assert.equal(again.added, 0);
    assert.equal(again.skipped, 1);
  });

  it("refuses to record a send the contact rules forbid, and records one they allow", async () => {
    const [lead] = await leadsForCycle(userId, autopilotId);
    const noEmail = await addLeads(userId, autopilotId, [
      { name: "Ada", source: "search" },
    ]);
    assert.equal(noEmail.added, 1);
    const withoutAddress = (await leadsForCycle(userId, autopilotId)).find(
      (item) => item.name === "Ada"
    );
    assert.ok(withoutAddress);
    const refused = await recordTouch(userId, {
      body: "Hi",
      channel: "email",
      leadId: withoutAddress.id,
    });
    assert.equal(refused.ok, false);

    const allowed = await recordTouch(userId, {
      body: "Hi Sam",
      channel: "email",
      leadId: lead.id,
    });
    assert.equal(allowed.ok, true);
    const tooSoon = await recordTouch(userId, {
      body: "Following up",
      channel: "email",
      leadId: lead.id,
    });
    assert.equal(tooSoon.ok, false);
  });
});
