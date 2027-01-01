import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { missionToolsBlocked } from "@/lib/missions/completion-guard";
import { notifyStep, runCycleStep } from "@/lib/missions/steps";
import {
  createMission,
  getMission,
  listMissionEvents,
  setMissionStatus,
} from "@/lib/missions/store";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

after(async () => {
  if (hasDatabase) {
    await db.$client.end({ timeout: 5 });
  }
});

describe("completed mission stays finished", { skip: !hasDatabase }, () => {
  it("does not plan or notify again after the mission is completed", async () => {
    const rows = (await db.execute(
      sql`INSERT INTO "User" (email) VALUES (${`done-${Date.now()}@example.test`}) RETURNING id`
    )) as unknown as { id: string }[];
    const userId = rows[0]?.id;
    assert.ok(userId);

    const created = await createMission({
      goal: "Finish the comparison",
      title: "Terminal test",
      userId,
    });
    await setMissionStatus(created.id, "completed");
    const current = await getMission(created.id);
    assert.equal(current?.status, "completed");
    assert.equal(
      missionToolsBlocked({ done: false, status: current?.status }),
      true
    );

    const result = await runCycleStep(created.id, 3);
    assert.equal(result.done, true);
    assert.equal(result.modelSteps, 0);

    await notifyStep(created.id, "Mission finished. Goal reached. Done.");
    await notifyStep(created.id, "Mission finished. Goal reached. Done.");
    const { events } = await listMissionEvents(created.id, { limit: 50 });
    const finishes = events.filter(
      (event) =>
        event.kind === "notify" && event.summary.startsWith("Mission finished.")
    );
    assert.equal(finishes.length, 1);

    await db.execute(sql`DELETE FROM "Mission" WHERE "userId" = ${userId}`);
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });
});
