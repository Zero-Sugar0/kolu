import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import {
  createAutopilot,
  deleteAutopilot,
  setAutopilotStatus,
  updateAutopilot,
} from "@/lib/autopilot/store";
import { db } from "@/lib/db/queries";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("owner autopilot updates", { skip: !hasDatabase }, () => {
  let userId: string;
  let otherId: string;
  let autopilotId: string;

  before(async () => {
    const stamp = Date.now();
    const rows = (await db.execute(
      sql`INSERT INTO "User" (email) VALUES (${`ap-owner-${stamp}@example.test`}), (${`ap-other-${stamp}@example.test`}) RETURNING id`
    )) as unknown as { id: string }[];
    userId = rows[0].id;
    otherId = rows[1].id;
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
    await db.execute(
      sql`DELETE FROM "User" WHERE id = ${userId} OR id = ${otherId}`
    );
  });

  it("returns false when no goal matches", async () => {
    assert.equal(
      await setAutopilotStatus(otherId, autopilotId, "paused"),
      false
    );
    assert.equal(
      await updateAutopilot(otherId, autopilotId, { name: "Nope" }),
      false
    );
    assert.equal(await deleteAutopilot(otherId, autopilotId), false);
  });

  it("lets the owner edit and delete a goal", async () => {
    assert.equal(
      await updateAutopilot(userId, autopilotId, {
        goal: "Find 5 leads",
        name: "Growth",
      }),
      true
    );
    assert.equal(await deleteAutopilot(userId, autopilotId), true);
  });
});
