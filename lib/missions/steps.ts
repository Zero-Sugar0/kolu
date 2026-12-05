import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import { notifyOwner } from "@/lib/missions/notify";
import { type CycleResult, planCycle } from "@/lib/missions/planner";
import {
  checkQuota,
  type MissionAction,
  type MissionStatus,
  parseMissionRules,
} from "@/lib/missions/rules";
import {
  beginCycle,
  countContacts,
  countSendsSince,
  getApproval,
  getMission,
  listMissionEvents,
  markWaiting,
  recordMissionEvent,
  setMissionStatus,
} from "@/lib/missions/store";

// Steps run with full Node.js access and retry on failure. Each one is a small
// read or write, so a retry does not leave half a change behind.

export async function loadMissionStep(missionId: string) {
  "use step";
  const row = await getMission(missionId);
  if (!row) {
    return null;
  }
  return {
    rules: row.rules,
    status: row.status as MissionStatus,
    userId: row.userId,
  };
}

export async function missionStatusStep(missionId: string) {
  "use step";
  const row = await getMission(missionId);
  return row?.status ?? null;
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

export async function beginCycleStep(missionId: string, cycle: number) {
  "use step";
  const status = await beginCycle(missionId, cycle);
  return status ?? null;
}

export async function markWaitingStep(missionId: string) {
  "use step";
  await markWaiting(missionId);
}

// Runs one planning cycle. A model or tool error is recorded and the mission
// carries on at the next cycle, instead of failing the run.
export async function runCycleStep(
  missionId: string,
  cycle: number
): Promise<CycleResult> {
  "use step";
  const mission = await getMission(missionId);
  if (!mission) {
    return { approvalIds: [], done: true, summary: "Mission not found." };
  }
  try {
    const events = await listMissionEvents(missionId, 15);
    const result = await planCycle({ cycle, events, mission });
    await recordMissionEvent({
      kind: "cycle",
      missionId,
      summary: `Cycle ${cycle}: ${result.summary || "No update this cycle."}`,
    });
    if (result.approvalIds.length > 0) {
      await notifyOwner({
        missionId,
        text: `${mission.title}: ${result.approvalIds.length} action(s) need your approval in Missions.`,
        userId: mission.userId,
      });
    }
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    await recordMissionEvent({
      kind: "error",
      missionId,
      summary: `Cycle ${cycle} failed and will be retried next cycle: ${message.slice(0, 300)}`,
    });
    return { approvalIds: [], done: false, summary: "" };
  }
}

export async function notifyStep(missionId: string, text: string) {
  "use step";
  const mission = await getMission(missionId);
  if (!mission) {
    return;
  }
  await notifyOwner({ missionId, text, userId: mission.userId });
}

// Runs an approved action. Held while the mission is paused, so the owner's
// pause is respected even after they approve.
export async function executeApprovedActionStep(approvalId: string) {
  "use step";
  const approval = await getApproval(approvalId);
  if (!approval) {
    return { status: "skipped" as const };
  }
  const mission = await getMission(approval.missionId);
  if (
    !mission ||
    mission.status === "stopped" ||
    mission.status === "completed" ||
    mission.status === "failed"
  ) {
    return { status: "skipped" as const };
  }
  if (mission.status === "paused") {
    return { status: "held" as const };
  }

  const payload = (approval.payload ?? {}) as {
    contact?: string | null;
    input?: unknown;
    toolName?: string;
  };
  const toolName = payload.toolName ?? "";
  const rules = parseMissionRules(mission.rules);
  const [sendsToday, contactsSoFar] = await Promise.all([
    countSendsSince(mission.id, startOfDay()),
    countContacts(mission.id),
  ]);
  const quota = checkQuota(
    approval.action as MissionAction,
    { contactsSoFar, sendsToday },
    rules
  );
  if (!quota.allowed) {
    await recordMissionEvent({
      kind: "blocked",
      missionId: mission.id,
      summary: quota.reason,
    });
    return { status: "blocked" as const };
  }

  const tools = await getAppsAgentTools(mission.userId);
  const tool = tools[toolName];
  if (!tool?.execute) {
    await recordMissionEvent({
      kind: "error",
      missionId: mission.id,
      summary: `Approved ${toolName || "action"} could not run: the app is not connected.`,
    });
    return { status: "failed" as const };
  }

  try {
    await tool.execute(payload.input, {
      context: undefined,
      messages: [],
      toolCallId: approvalId,
    } as unknown as Parameters<NonNullable<typeof tool.execute>>[1]);
    await recordMissionEvent({
      data: { contact: payload.contact ?? null, toolName },
      kind: "sent",
      missionId: mission.id,
      summary: `Sent after approval: ${toolName}${payload.contact ? ` to ${payload.contact}` : ""}.`,
    });
    return { status: "done" as const };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    await recordMissionEvent({
      kind: "error",
      missionId: mission.id,
      summary: `Approved ${toolName} failed: ${message.slice(0, 300)}`,
    });
    return { status: "failed" as const };
  }
}

function startOfDay() {
  const day = new Date();
  day.setUTCHours(0, 0, 0, 0);
  return day;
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
  const { expireApproval } = await import("@/lib/missions/store");
  await expireApproval(approvalId);
}
