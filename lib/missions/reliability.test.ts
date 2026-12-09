import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { mission } from "@/lib/db/schema";
import {
  beginAction,
  failAction,
  finishAction,
} from "@/lib/missions/action-log";
import {
  claimRunId,
  createMission,
  listMissionsForWatchdog,
} from "@/lib/missions/store";

// Runs only against a real database (POSTGRES_URL).
const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("mission reliability", { skip: !hasDatabase }, () => {
  let userId: string;
  let missionId: string;

  before(async () => {
    const rows = (await db.execute(
      sql`INSERT INTO "User" (email) VALUES (${`rel-${Date.now()}@example.test`}) RETURNING id`
    )) as unknown as { id: string }[];
    userId = rows[0].id;
    const row = await createMission({
      goal: "Test the reliability rules",
      title: "Reliability",
      userId,
    });
    missionId = row.id;
  });

  after(async () => {
    await db.execute(sql`DELETE FROM "Mission" WHERE "userId" = ${userId}`);
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });

  it("runs an action once, then returns its saved outcome on a retry", async () => {
    const key = `key-${Date.now()}-a`;
    assert.deepEqual(await beginAction({ key, missionId, toolName: "send" }), {
      state: "run",
    });
    await finishAction(key, { id: "msg-1", ok: true });
    assert.deepEqual(await beginAction({ key, missionId, toolName: "send" }), {
      output: { id: "msg-1", ok: true },
      state: "done",
    });
  });

  it("reports an interrupted action as unknown rather than repeating it", async () => {
    const key = `key-${Date.now()}-b`;
    assert.deepEqual(await beginAction({ key, missionId, toolName: "send" }), {
      state: "run",
    });
    // No finish: the attempt is treated as interrupted.
    assert.deepEqual(await beginAction({ key, missionId, toolName: "send" }), {
      state: "unknown",
    });
  });

  it("lets a failed action be tried again, once", async () => {
    const key = `key-${Date.now()}-c`;
    assert.deepEqual(await beginAction({ key, missionId, toolName: "send" }), {
      state: "run",
    });
    await failAction(key, "network error");
    assert.deepEqual(await beginAction({ key, missionId, toolName: "send" }), {
      state: "run",
    });
  });

  it("claims a run id only once", async () => {
    assert.equal(await claimRunId(missionId, "mission-first"), true);
    assert.equal(await claimRunId(missionId, "mission-second"), false);
    const [row] = await db
      .select({ runId: mission.runId })
      .from(mission)
      .where(eq(mission.id, missionId));
    assert.equal(row.runId, "mission-first");
  });

  it("lists active missions with a run for the watchdog", async () => {
    const rows = await listMissionsForWatchdog();
    assert.ok(rows.some((row) => row.id === missionId));
  });
});
