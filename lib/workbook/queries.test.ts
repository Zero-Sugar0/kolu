import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq, sql } from "drizzle-orm";
import { createTask } from "@/lib/business/store";
import { db } from "@/lib/db/queries";
import { task } from "@/lib/db/schema";
import { getWorkbookData } from "@/lib/workbook/queries";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("workbook pagination", { skip: !hasDatabase }, () => {
  let userId: string;

  before(async () => {
    const rows = (await db.execute(
      sql`INSERT INTO "User" (email) VALUES (${`page-${Date.now()}@example.test`}) RETURNING id`
    )) as unknown as { id: string }[];
    userId = rows[0].id;
    await Promise.all(
      Array.from({ length: 25 }, (_, index) =>
        createTask({
          idempotencyKey: `page-${index}-${Date.now()}`,
          title: index === 0 ? "Keep the open task" : `Task ${index}`,
          userId,
        })
      )
    );
  });

  after(async () => {
    await db.delete(task).where(eq(task.userId, userId));
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });

  it("pages tasks and can still find an open task by search", async () => {
    const first = await getWorkbookData(userId, { page: 1, tab: "tasks" });
    assert.equal(first.tasks.length, 20);
    assert.equal(first.tasksTotal, 25);
    const second = await getWorkbookData(userId, { page: 2, tab: "tasks" });
    assert.equal(second.tasks.length, 5);
    const found = await getWorkbookData(userId, {
      query: "Keep the open task",
      tab: "tasks",
    });
    assert.equal(found.tasks.length, 1);
    assert.equal(found.tasks[0]?.title, "Keep the open task");
  });

  it("loads only the requested tab", async () => {
    const data = await getWorkbookData(userId, { tab: "memory" });
    assert.equal(data.tasks.length, 0);
    assert.equal(data.plans.length, 0);
  });
});
