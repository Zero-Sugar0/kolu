import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { mission, missionApproval } from "@/lib/db/schema";
import {
  beginCycleStep,
  failMissionStep,
  resolveUnclaimedApproval,
} from "@/lib/missions/steps";
import {
  createApproval,
  createMission,
  getMission,
  setRunId,
} from "@/lib/missions/store";

// Run-ownership and send-safety checks. They need a real database (POSTGRES_URL) and
// skip without one.
const hasDatabase = Boolean(process.env.POSTGRES_URL);

// Close the pool, or the process waits for idle connections before it exits.
after(async () => {
  await db.$client.end({ timeout: 5 });
});

describe("mission run ownership", { skip: !hasDatabase }, () => {
  let userId: string;
  let missionId: string;

  before(async () => {
    const rows = (await db.execute(
      sql`INSERT INTO "User" (email) VALUES (${`own-${Date.now()}@example.test`}) RETURNING id`
    )) as unknown as { id: string }[];
    userId = rows[0].id;
    const row = await createMission({
      goal: "Test run ownership",
      title: "Ownership test",
      userId,
    });
    missionId = row.id;
    await setRunId(missionId, "run-a");
  });

  after(async () => {
    await db
      .delete(missionApproval)
      .where(eq(missionApproval.missionId, missionId));
    await db.delete(mission).where(eq(mission.id, missionId));
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });

  it("a replaced run cannot begin a cycle", async () => {
    await setRunId(missionId, "run-b");
    const status = await beginCycleStep(missionId, 1, "run-a");
    assert.equal(status, "superseded");
    const row = await getMission(missionId);
    assert.equal(row?.cycles, 0);
  });

  it("the owning run begins a cycle and the counter never moves back", async () => {
    const first = await beginCycleStep(missionId, 1, "run-b");
    assert.equal(first, "active");
    await beginCycleStep(missionId, 0, "run-b");
    const row = await getMission(missionId);
    assert.equal(row?.cycles, 1);
  });

  it("a failure from a replaced run does not fail a healthy mission", async () => {
    await failMissionStep(missionId, "run-a", "boom");
    const row = await getMission(missionId);
    assert.notEqual(row?.status, "failed");
  });

  it("an approval left in sending is reported unknown and not sent again", async () => {
    const approval = await createApproval({
      action: "send_outreach",
      missionId,
      payload: { input: {}, toolName: "send_test" },
      reason: "Testing that a sending approval is not sent twice.",
      summary: "Test send",
      userId,
    });
    // An earlier run marked it "sending" and then stopped.
    await db
      .update(missionApproval)
      .set({ status: "sending" })
      .where(eq(missionApproval.id, approval.id));
    const owner = { id: missionId, title: "Ownership test", userId };
    const outcome = await resolveUnclaimedApproval(
      approval.id,
      owner,
      "send_test"
    );
    assert.equal(outcome.status, "unknown");
    const again = await resolveUnclaimedApproval(
      approval.id,
      owner,
      "send_test"
    );
    assert.equal(again.status, "skipped");
  });
});
