import "server-only";

import { candidateKeys } from "@/lib/missions/keys";
import { signalMission } from "@/lib/missions/signals";
import {
  claimMissionWaitKey,
  findMissionsWaitingFor,
  recordMissionEvent,
} from "@/lib/missions/store";

// Wakes the owner's missions that are waiting for something this event carries.
// The mission gets a note with what arrived, and its next cycle runs early. An
// event that arrives before the wait starts is kept for it (lookback).
export async function wakeMissionsForEvent({
  data,
  triggerSlug,
  userId,
}: {
  data: unknown;
  triggerSlug: string;
  userId: string;
}): Promise<string[]> {
  const keys = candidateKeys(data);
  const waiting = await findMissionsWaitingFor(userId, keys);
  const excerpt = JSON.stringify(data ?? {}).slice(0, 300);
  const claims = await Promise.all(
    waiting.map(async (row) => ({
      claimed: await claimMissionWaitKey(row.id, row.waitKey),
      row,
    }))
  );
  const won = claims.filter((claim) => claim.claimed).map((claim) => claim.row);
  await Promise.all(
    won.map(async (row) => {
      await recordMissionEvent({
        kind: "note",
        missionId: row.id,
        summary: `${triggerSlug} arrived for "${row.waitKey}". ${excerpt}`,
      });
      await signalMission(row.runId, row.id, { type: "wake" });
    })
  );
  const woken = won.map((row) => row.id);
  return woken;
}
