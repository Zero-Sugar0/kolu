import "server-only";

import { getRun, resumeHook, start } from "workflow/api";
import { notifyOwner } from "@/lib/missions/notify";
import {
  isTerminal,
  missionApprovalToken,
  missionSignalToken,
  parseMissionRules,
} from "@/lib/missions/rules";
import {
  createMission,
  decideApproval,
  getMission,
  recordMissionEvent,
  setMissionStatus,
  setRunId,
  updateMissionRules,
} from "@/lib/missions/store";
import { missionWorkflow } from "@/lib/missions/workflow";

// Shared by the HTTP routes and the chat tools, so both start and stop a
// mission the same way.
export async function startMission(input: {
  chatId?: string | null;
  goal: string;
  modelId?: string;
  rules?: unknown;
  title: string;
  userId: string;
}) {
  const row = await createMission(input);
  await notifyOwner({
    missionId: row.id,
    text: `Started "${row.title}". It checks in every ${row.rules.cycleEveryMinutes} min, for up to ${row.rules.maxCycles} cycles. Model: ${row.modelId}.`,
    userId: row.userId,
  });
  const run = await start(missionWorkflow, [row.id]);
  await setRunId(row.id, run.runId);
  return { ...row, runId: run.runId };
}

// Rules are merged over the current ones and validated. The sleeping cycle is
// woken so the new cycle length or quiet hours apply straight away.
export async function editMissionRules(
  id: string,
  patch: Record<string, unknown>
) {
  const current = await getMission(id);
  if (!current) {
    return { ok: false as const, reason: "not_found" as const };
  }
  const rules = parseMissionRules({ ...current.rules, ...patch });
  const row = await updateMissionRules(id, rules);
  if (!row) {
    return { ok: false as const, reason: "conflict" as const };
  }
  await recordMissionEvent({
    kind: "rules",
    missionId: id,
    summary: `Rules changed: every ${rules.cycleEveryMinutes} min, up to ${rules.maxSendsPerDay} sends a day, quiet hours ${
      rules.quietHours
        ? `${rules.quietHours.startHour}:00 to ${rules.quietHours.endHour}:00 (${rules.quietHours.timeZone})`
        : "off"
    }.`,
  });
  await resumeHook(missionSignalToken(id), { type: "rules" }).catch(
    () => undefined
  );
  return { ok: true as const, rules };
}

export async function stopMission(
  id: string,
  reason = "Stopped by the owner."
) {
  const row = await getMission(id);
  if (!row) {
    return { ok: false as const, reason: "not_found" as const };
  }
  if (isTerminal(row.status)) {
    return { alreadyEnded: true, ok: true as const, status: row.status };
  }

  const changed = await setMissionStatus(id, "stopped");
  if (!changed) {
    return { ok: false as const, reason: "conflict" as const };
  }
  await recordMissionEvent({
    kind: "stop_requested",
    missionId: id,
    summary: reason,
  });

  // Cancelling the run stops any step in flight. Resuming the signal wakes a
  // mission that is sleeping between cycles. Either may already be finished.
  if (row.runId) {
    await getRun(row.runId)
      .cancel()
      .catch(() => undefined);
  }
  await resumeHook(missionSignalToken(id), { reason, type: "stop" }).catch(
    () => undefined
  );
  return { alreadyEnded: false, ok: true as const, status: "stopped" as const };
}

export async function pauseMission(id: string) {
  const row = await getMission(id);
  if (!row) {
    return { ok: false as const, reason: "not_found" as const };
  }
  if (isTerminal(row.status)) {
    return { ok: false as const, reason: "conflict" as const };
  }
  const changed = await setMissionStatus(id, "paused");
  if (!changed) {
    return { ok: false as const, reason: "conflict" as const };
  }
  await recordMissionEvent({
    kind: "paused",
    missionId: id,
    summary: "Paused by the owner.",
  });
  // Wakes a mission that is sleeping between cycles, so it sees the pause now.
  await resumeHook(missionSignalToken(id), { type: "wake" }).catch(
    () => undefined
  );
  return { ok: true as const, status: "paused" as const };
}

export async function resumeMission(id: string) {
  const row = await getMission(id);
  if (!row) {
    return { ok: false as const, reason: "not_found" as const };
  }
  if (row.status !== "paused") {
    return { ok: false as const, reason: "conflict" as const };
  }
  const changed = await setMissionStatus(id, "active");
  if (!changed) {
    return { ok: false as const, reason: "conflict" as const };
  }
  await recordMissionEvent({
    kind: "resumed",
    missionId: id,
    summary: "Resumed by the owner.",
  });
  await resumeHook(missionSignalToken(id), { type: "wake" }).catch(
    () => undefined
  );
  return { ok: true as const, status: "active" as const };
}

export async function decideMissionApproval(input: {
  approvalId: string;
  decision: "approved" | "rejected";
  note?: string;
}) {
  const row = await decideApproval(input.approvalId, {
    decision: input.decision,
    note: input.note,
  });
  if (!row) {
    return null;
  }
  // The workflow may still be waiting on this approval. If it is not, it
  // reads the stored decision when it gets there.
  await resumeHook(missionApprovalToken(input.approvalId), {
    decision: input.decision,
    note: input.note,
  }).catch(() => undefined);
  return row;
}
