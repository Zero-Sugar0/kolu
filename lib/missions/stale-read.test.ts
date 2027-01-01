import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import { getMemoryFile, writeMemoryFile } from "@/lib/business/memory-files";
import { db } from "@/lib/db/queries";
import { actionKey } from "@/lib/missions/action-key";
import { beginAction, finishAction } from "@/lib/missions/action-log";
import { shouldReplayMissionAction } from "@/lib/missions/action-replay";
import { createMission } from "@/lib/missions/store";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

after(async () => {
  if (hasDatabase) {
    await db.$client.end({ timeout: 5 });
  }
});

describe("memory read after write", { skip: !hasDatabase }, () => {
  it("returns the fresh file after a write, even when an earlier read was logged", async () => {
    const rows = (await db.execute(
      sql`INSERT INTO "User" (email) VALUES (${`stale-${Date.now()}@example.test`}) RETURNING id`
    )) as unknown as { id: string }[];
    const userId = rows[0]?.id;
    assert.ok(userId);

    await writeMemoryFile({
      content: "OLD comparison notes",
      mode: "replace",
      rawName: "notes",
      userId,
    });

    const mission = await createMission({
      goal: "Compare vendors",
      title: "Stale read",
      userId,
    });

    const first = await getMemoryFile(userId, "notes");
    assert.equal(first?.content, "OLD comparison notes");

    // The old cycle memo stored this read under cycle + tool + args.
    const key = actionKey({
      cycle: 1,
      input: { name: "notes" },
      missionId: mission.id,
      toolName: "readMemoryFile",
    });
    const begun = await beginAction({
      key,
      missionId: mission.id,
      toolName: "readMemoryFile",
    });
    assert.equal(begun.state, "run");
    await finishAction(key, {
      content: first?.content,
      description: first?.description,
      name: "notes",
    });

    await writeMemoryFile({
      content: "NEW comparison notes",
      mode: "replace",
      rawName: "notes",
      userId,
    });

    assert.equal(shouldReplayMissionAction("readMemoryFile"), false);

    const replayed = await beginAction({
      key,
      missionId: mission.id,
      toolName: "readMemoryFile",
    });
    // The log still holds the old read. The planner must ignore that memo.
    assert.equal(replayed.state, "done");
    if (replayed.state === "done") {
      assert.equal(
        (replayed.output as { content?: string }).content,
        "OLD comparison notes"
      );
    }

    const fresh = await getMemoryFile(userId, "notes");
    assert.equal(fresh?.content, "NEW comparison notes");

    await db.execute(sql`DELETE FROM "Mission" WHERE "userId" = ${userId}`);
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });
});
