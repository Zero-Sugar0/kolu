import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import { buildDashboard } from "@/lib/dashboard/data";
import { db } from "@/lib/db/queries";

// Runs only against a real database (POSTGRES_URL).
const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("dashboard data", { skip: !hasDatabase }, () => {
  let userId: string;

  before(async () => {
    const rows = (await db.execute(
      sql`INSERT INTO "User" (email) VALUES (${`dash-${Date.now()}@example.test`}) RETURNING id`
    )) as unknown as { id: string }[];
    userId = rows[0].id;
  });

  after(async () => {
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });

  it("builds every section for an owner with no records, with zeros rather than errors", async () => {
    const data = await buildDashboard({
      now: new Date("2026-12-11T14:30:00Z"),
      range: "week",
      sections: [
        "spend",
        "calls",
        "conversations",
        "missions",
        "performance",
        "tasks",
        "approvals",
      ],
      userId,
    });
    assert.equal(data.range, "week");
    assert.ok(data.metrics.length > 0);
    assert.ok(data.metrics.every((metric) => metric.value !== undefined));
    assert.equal(
      data.series.find((series) => series.label === "Calls")?.points.length,
      7
    );
    assert.equal(
      data.tables.find((table) => table.title === "Open tasks")?.rows.length,
      0
    );
  });

  it("reads only the sections asked for", async () => {
    const data = await buildDashboard({
      range: "today",
      sections: ["approvals"],
      userId,
    });
    assert.deepEqual(
      data.metrics.map((metric) => metric.label),
      ["Waiting for you"]
    );
    assert.equal(data.series.length, 0);
  });
});
