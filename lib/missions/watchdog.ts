import "server-only";

import { parseMissionRules } from "@/lib/missions/rules";
import {
  isStalled,
  progressBaseline,
  shouldNotifyStall,
} from "@/lib/missions/stall-rules";
import {
  listMissionsForWatchdog,
  markStallNotified,
  recordMissionEvent,
} from "@/lib/missions/store";
import { notifyOwnerNow } from "@/lib/owner/notify";

// Finds missions that have stopped moving and tells their owner, at most once a day.
// Nothing is restarted automatically: a stuck run is a decision for the owner.
export async function runMissionWatchdog(now = new Date()) {
  const rows = await listMissionsForWatchdog();
  let stalled = 0;
  let notified = 0;
  for (const row of rows) {
    const rules = parseMissionRules(row.rules);
    const lastProgressAt = progressBaseline({
      createdAt: row.createdAt,
      lastEventAt: row.lastEventAt,
      startAt: row.startAt,
    });
    if (
      !isStalled({
        cycleEveryMinutes: rules.cycleEveryMinutes,
        lastProgressAt,
        now,
        startAt: row.startAt,
        status: row.status,
        waitKey: row.waitKey,
      })
    ) {
      continue;
    }
    stalled += 1;
    if (!shouldNotifyStall({ notifiedAt: row.stallNotifiedAt, now })) {
      continue;
    }
    // biome-ignore lint/performance/noAwaitInLoops: each stalled mission is handled in turn
    await recordMissionEvent({
      kind: "note",
      missionId: row.id,
      summary: `No progress since ${lastProgressAt.toISOString()}. The owner has been told.`,
    });
    const result = await notifyOwnerNow({
      text: `The mission "${row.title}" has not made progress since ${lastProgressAt.toISOString().slice(0, 16).replace("T", " ")} UTC. It may need attention: you can ask me to check it, pause it or restart it.`,
      userId: row.userId,
    });
    if (!result.limited) {
      await markStallNotified(row.id, now);
      notified += 1;
    }
  }
  return { checked: rows.length, notified, stalled };
}
