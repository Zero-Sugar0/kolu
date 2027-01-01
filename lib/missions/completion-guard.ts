import { isTerminal, type MissionStatus } from "@/lib/missions/rules";

// After missionDone succeeds, or after the stored status is terminal, the
// cycle must not run another tool. The database status stays active until
// finish() runs, so the in-cycle flag is required as well as the stored status.
export function missionToolsBlocked(input: {
  done: boolean;
  status?: MissionStatus | string | null;
}): boolean {
  if (input.done) {
    return true;
  }
  if (!input.status) {
    return false;
  }
  return isTerminal(input.status as MissionStatus);
}

export const MISSION_DONE_TOOL_ERROR =
  "The mission has ended. Do not run any more actions.";

export function completionNoticeAlreadySent(
  summaries: readonly string[]
): boolean {
  return summaries.some((summary) => summary.startsWith("Mission finished."));
}
