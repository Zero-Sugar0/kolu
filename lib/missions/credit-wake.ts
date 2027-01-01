import "server-only";

import { and, eq, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { mission } from "@/lib/db/schema";
import { signalMission } from "@/lib/missions/signals";

// Missions blocked on credits wait on a timer. A top-up wakes them so they can
// try the same cycle again.
export async function wakeMissionsForCredits(userId: string): Promise<void> {
  const rows = await db
    .select({ id: mission.id, runId: mission.runId })
    .from(mission)
    .where(
      and(
        eq(mission.userId, userId),
        eq(mission.status, "active"),
        isNotNull(mission.runId)
      )
    );
  for (const row of rows) {
    try {
      // biome-ignore lint/performance/noAwaitInLoops: each mission is signalled in turn
      await signalMission(row.runId, row.id, { type: "wake" });
    } catch (error) {
      console.warn(
        "[missions] could not wake a mission after a credit top-up",
        error instanceof Error ? error.name : "UnknownError"
      );
    }
  }
}
