import type { MissionAction, MissionStatus } from "@/lib/missions/rules";
import {
  countSendsSince,
  createApproval,
  expireApproval,
  getApproval,
  getMission,
  recordMissionEvent,
  setMissionStatus,
} from "@/lib/missions/store";

// Steps run with full Node.js access and retry on failure. Each one is a
// single database write or read, so a retry cannot leave half a change behind.

export type MissionProposal = {
  action: MissionAction;
  contact?: string;
  payload?: Record<string, unknown>;
  summary: string;
};

export async function loadMissionStep(missionId: string) {
  "use step";
  const row = await getMission(missionId);
  if (!row) {
    return null;
  }
  // Only what the workflow needs crosses the step boundary.
  return {
    cycles: row.cycles,
    rules: row.rules,
    status: row.status as MissionStatus,
    userId: row.userId,
  };
}

export async function isStoppedStep(missionId: string) {
  "use step";
  const row = await getMission(missionId);
  return !row || row.status === "stopped" || row.status === "completed";
}

export async function recordEventStep(
  missionId: string,
  kind: string,
  summary: string,
  data?: Record<string, unknown>
) {
  "use step";
  await recordMissionEvent({ data, kind, missionId, summary });
}

export async function setStatusStep(
  missionId: string,
  status: MissionStatus,
  extra: { cycles?: number; lastError?: string | null } = {}
) {
  "use step";
  const changed = await setMissionStatus(missionId, status, extra);
  return changed;
}

// Phase 0 runs no planner yet. The cycle records that it ran, so the timeline
// and the wait/stop behaviour can be checked end to end. Phase 1 fills in
// proposals from the model.
export async function runCycleStep(
  missionId: string,
  cycle: number
): Promise<{ proposals: MissionProposal[] }> {
  "use step";
  await recordMissionEvent({
    kind: "cycle",
    missionId,
    summary: `Cycle ${cycle} ran. The planner is not connected yet, so nothing was proposed.`,
  });
  return { proposals: [] };
}

export async function outboundUsageStep(missionId: string) {
  "use step";
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  return {
    contactsSoFar: 0,
    sendsToday: await countSendsSince(missionId, startOfDay),
  };
}

export async function createApprovalStep(input: {
  action: MissionAction;
  missionId: string;
  payload?: Record<string, unknown>;
  summary: string;
  userId: string;
}) {
  "use step";
  const row = await createApproval(input);
  return { id: row.id };
}

export async function readApprovalStep(approvalId: string) {
  "use step";
  const row = await getApproval(approvalId);
  return row
    ? { decisionNote: row.decisionNote, status: row.status }
    : { decisionNote: null, status: "expired" };
}

export async function expireApprovalStep(approvalId: string) {
  "use step";
  await expireApproval(approvalId);
}
