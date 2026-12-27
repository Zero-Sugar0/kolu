// Rules for the mission card in the chat. Pure, so they are tested. A mission posts one update per
// notice; the chat shows a single card for each mission, at its latest update, and only after
// the mission has finished.

export const MISSION_UPDATE_PART = "mission-update";

type PartLike = { missionId?: unknown; type?: unknown };
type MessageLike = { id: string; parts: PartLike[] };

// The message that holds the latest update for each mission. Older updates for the same mission
// are not shown: the card at the latest one reads the finished mission.
export function latestMissionUpdateIds(messages: MessageLike[]): Set<string> {
  const latest = new Map<string, string>();
  for (const message of messages) {
    for (const part of message.parts) {
      if (
        part.type === MISSION_UPDATE_PART &&
        typeof part.missionId === "string"
      ) {
        latest.set(part.missionId, message.id);
      }
    }
  }
  return new Set(latest.values());
}

export const TERMINAL_MISSION_STATUSES = [
  "completed",
  "failed",
  "stopped",
] as const;

export function isTerminalMissionStatus(status: string): boolean {
  return (TERMINAL_MISSION_STATUSES as readonly string[]).includes(status);
}

// Chat cards appear only after the mission has finished, so the thread is not
// polling live progress. The dedicated mission page still shows live state.
export function showMissionCardInChat(status: string): boolean {
  return isTerminalMissionStatus(status);
}

export type MissionOutcome = {
  text: string;
  tone: "done" | "stopped";
};

// The line that says how a finished mission ended, shown in the card. Completed says
// what it reached and how many steps are still open. Stopped says why. Failed is not
// handled here: the card shows the error for it. Null while the mission is still going.
export function missionOutcome(
  status: string,
  events: { kind: string; summary: string }[],
  steps: { status: string }[]
): MissionOutcome | null {
  const lastOf = (kind: string) =>
    [...events].reverse().find((event) => event.kind === kind)?.summary;

  if (status === "completed") {
    const open = steps.filter(
      (step) => step.status !== "done" && step.status !== "skipped"
    ).length;
    const base = lastOf("completed") ?? "The mission finished.";
    const note =
      open > 0 ? ` ${open} ${open === 1 ? "step" : "steps"} still open.` : "";
    return { text: `${base}${note}`, tone: "done" };
  }
  if (status === "stopped") {
    return {
      text: lastOf("stopped") ?? "Stopped by the owner.",
      tone: "stopped",
    };
  }
  return null;
}
