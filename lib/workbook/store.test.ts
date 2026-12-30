import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq, sql } from "drizzle-orm";
import {
  archivePlan,
  archiveTask,
  createPlan,
  createTask,
  saveMemory,
  updateMemoryById,
  updatePlan,
  updateTask,
} from "@/lib/business/store";
import { db } from "@/lib/db/queries";
import { businessMemory, plan, task } from "@/lib/db/schema";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("owner workbook store", { skip: !hasDatabase }, () => {
  let userId: string;
  let otherId: string;

  before(async () => {
    const stamp = Date.now();
    const rows = (await db.execute(
      sql`INSERT INTO "User" (email) VALUES (${`wb-${stamp}@example.test`}), (${`wb-other-${stamp}@example.test`}) RETURNING id`
    )) as unknown as { id: string }[];
    userId = rows[0].id;
    otherId = rows[1].id;
  });

  after(async () => {
    await db.delete(task).where(eq(task.userId, userId));
    await db.delete(plan).where(eq(plan.userId, userId));
    await db.delete(businessMemory).where(eq(businessMemory.userId, userId));
    await db.execute(
      sql`DELETE FROM "User" WHERE id = ${userId} OR id = ${otherId}`
    );
  });

  it("lets the owner edit, complete, and archive a task", async () => {
    const created = await createTask({
      assignee: "Sam",
      description: "Call the supplier",
      idempotencyKey: `owner-${Date.now()}`,
      title: "Supplier call",
      userId,
    });
    const updated = await updateTask({
      patch: { status: "done", title: "Supplier called" },
      taskId: created.task.id,
      userId,
    });
    assert.equal(updated?.status, "done");
    assert.equal(updated?.title, "Supplier called");
    const archived = await archiveTask({ taskId: created.task.id, userId });
    assert.equal(archived?.status, "cancelled");
    const stolen = await updateTask({
      patch: { title: "Nope" },
      taskId: created.task.id,
      userId: otherId,
    });
    assert.equal(stolen, null);
  });

  it("lets the owner edit, complete, and archive a plan", async () => {
    const created = await createPlan({
      objective: "Open Saturday",
      steps: ["Confirm staff", "Post hours"],
      userId,
    });
    const updated = await updatePlan({
      patch: { objective: "Open Sunday", status: "completed" },
      planId: created.plan.id,
      userId,
    });
    assert.equal(updated?.objective, "Open Sunday");
    assert.equal(updated?.status, "completed");
    const archived = await archivePlan({ planId: created.plan.id, userId });
    assert.equal(archived?.status, "archived");
  });

  it("lets the owner edit a memory fact", async () => {
    const saved = await saveMemory({
      content: "Open Friday",
      key: "hours",
      userId,
    });
    const edited = await updateMemoryById({
      content: "Open Saturday",
      id: saved.id,
      userId,
    });
    assert.equal(edited?.content, "Open Saturday");
    assert.equal(edited?.autoSaved, false);
    const stolen = await updateMemoryById({
      content: "Stolen",
      id: saved.id,
      userId: otherId,
    });
    assert.equal(stolen, null);
  });
});
