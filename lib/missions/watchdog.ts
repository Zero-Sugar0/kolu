import "server-only";

import { randomUUID } from "node:crypto";
import { isOrphanedRun } from "@/lib/missions/orphan-rules";
import { parseMissionRules } from "@/lib/missions/rules";
import { startMissionRun } from "@/lib/missions/signals";
import {
  isStalled,
  progressBaseline,
  shouldNotifyStall,
} from "@/lib/missions/stall-rules";
import {
  claimRunRestart,
  listMissionsForWatchdog,
  markStallNotified,
  recordMissionEvent,
  runStartState,
} from "@/lib/missions/store";
import { alertOwnerFailure } from "@/lib/recovery/alerts";

type WatchdogRow = Awaited<ReturnType<typeof listMissionsForWatchdog>>[number];

// Starts again a run whose start was saved but never began. Only a run that never
// began is restarted, so a live run is never doubled. Returns true when it did.
async function restartIfOrphaned(row: WatchdogRow, now: Date) {
  if (!row.runId || row.status !== "active") {
    return false;
  }
  const starts = await runStartState(row.id, row.runId);
  if (
    !isOrphanedRun({
      claimedAt: row.updatedAt,
      now,
      startAt: row.startAt,
      ...starts,
    })
  ) {
    return false;
  }
  const nextRunId = `mission-${row.id}-r${randomUUID()}`;
  const claimed = await claimRunRestart(row.id, row.runId, nextRunId, now);
  if (!claimed) {
    return false;
  }
  await recordMissionEvent({
    kind: "restarted",
    missionId: row.id,
    summary: `The run never began, so it was started again from cycle ${row.cycles + 1}.`,
  });
  try {
    await startMissionRun(row.id, {
      runId: nextRunId,
      startAt: row.startAt,
      startCycle: row.cycles + 1,
    });
  } catch (error) {
    // The new run id is saved without a workflow, so the next tick finds it again
    // once the grace period passes and tries once more.
    console.error("[mission-watchdog] restart could not be triggered", {
      error,
      missionId: row.id,
    });
  }
  return true;
}

// Finds missions that have stopped moving and tells their owner, at most once a day.
// A run that never began is started again. Any other stuck run is a decision for the owner.
export async function runMissionWatchdog(now = new Date()) {
  const rows = await listMissionsForWatchdog();
  let restarted = 0;
  let stalled = 0;
  let notified = 0;
  for (const row of rows) {
    // biome-ignore lint/performance/noAwaitInLoops: each mission is checked in turn
    if (await restartIfOrphaned(row, now)) {
      restarted += 1;
      continue;
    }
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
    await recordMissionEvent({
      kind: "note",
      missionId: row.id,
      summary: `No progress since ${lastProgressAt.toISOString()}. The owner has been told.`,
    });
    const result = await alertOwnerFailure({
      critical: true,
      source: "mission",
      text: `The mission "${row.title}" has not made progress since ${lastProgressAt.toISOString().slice(0, 16).replace("T", " ")} UTC. It may need attention: you can ask me to check it, pause it or restart it.`,
      userId: row.userId,
    });
    if (!result.limited) {
      await markStallNotified(row.id, now);
      notified += 1;
    }
  }
  return { checked: rows.length, notified, restarted, stalled };
}
