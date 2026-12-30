import "server-only";

import { randomUUID } from "node:crypto";
import type { ToolSet } from "ai";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { createTask, getUserTimeZone } from "@/lib/business/store";
import type { MissionApproval } from "@/lib/db/schema";
import { applyKnowledgeProposal } from "@/lib/knowledge/store";
import { nativeMissionTools } from "@/lib/missions/native-tools";

import { notifyOwner } from "@/lib/missions/notify";
import { isTerminal, parseMissionRules } from "@/lib/missions/rules";
import {
  cancelMissionRun,
  signalApproval,
  signalMission,
  startMissionRun,
} from "@/lib/missions/signals";
import {
  claimRunId,
  createMission,
  decideApproval,
  getApproval,
  getMission,
  noteApprovalOutcome,
  setMissionStatus,
  updateMissionRules,
} from "@/lib/missions/store";

// Shared by the HTTP routes and the chat tools, so both control a mission the
// same way. Every change is written to the database first. The signal only
// wakes the run, which then re-reads the database.

export async function startMission(input: {
  chatId?: string | null;
  goal: string;
  idempotencyKey?: string;
  modelId?: string;
  notify?: boolean;
  rules?: unknown;
  startAt?: Date | null;
  title: string;
  userId: string;
}) {
  // No plan, no missions. Agent tools reach this path too, so it is checked here.
  if (!(await entitledPlanFor(input.userId))) {
    throw new Error("Choose a plan to start a mission.");
  }
  const row = await createMission(input);
  if (input.notify !== false) {
    await notifyOwner({
      missionId: row.id,
      text: `Started "${row.title}". It checks in every ${row.rules.cycleEveryMinutes} min, for up to ${row.rules.maxCycles} cycles. Model: ${row.modelId}.`,
      userId: row.userId,
    });
  }
  const candidate = `mission-${row.id}-${randomUUID()}`;
  const claimed = await claimRunId(row.id, candidate);
  if (!claimed) {
    // Another start already claimed the run, so this one is a repeat.
    const current = await getMission(row.id);
    return { ...row, runId: current?.runId ?? null };
  }
  try {
    const runId = await startMissionRun(row.id, {
      runId: candidate,
      startAt: row.startAt,
    });
    return { ...row, runId };
  } catch (error) {
    // Without a run the mission can never start, so it is marked failed now.
    const message = error instanceof Error ? error.message : "Unknown error";
    await setMissionStatus(row.id, "failed", { lastError: message });
    throw error;
  }
}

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
  await notifyOwner({
    missionId: id,
    text: `Rules changed: every ${rules.cycleEveryMinutes} min, quiet hours ${
      rules.quietHours
        ? `${rules.quietHours.startHour}:00 to ${rules.quietHours.endHour}:00 (${rules.quietHours.timeZone})`
        : "off"
    }.`,
    userId: current.userId,
  });
  // Rules are already saved. A notify 400 (run already finished) must not
  // surface as an edit failure, same as pause, resume, and stop.
  await signalMission(row.runId, id, { type: "rules" }).catch(() => undefined);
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
  await notifyOwner({
    missionId: id,
    text: `Stopped. ${reason}`,
    userId: row.userId,
  });

  // Cancelling ends any step in flight and any wait, at once. Notify on a
  // cancelled run returns 400 from /v2/notify, so the stop signal is sent
  // only when cancel fails.
  try {
    await cancelMissionRun(row.runId);
  } catch {
    await signalMission(row.runId, id, { reason, type: "stop" }).catch(
      () => undefined
    );
  }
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
  await notifyOwner({
    missionId: id,
    text: "Paused. It will not run until you resume it.",
    userId: row.userId,
  });
  await signalMission(row.runId, id, { type: "wake" }).catch(() => undefined);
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
  await notifyOwner({
    missionId: id,
    text: "Resumed. It will run its next cycle now.",
    userId: row.userId,
  });
  await signalMission(row.runId, id, { type: "wake" }).catch(() => undefined);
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
  // The decision is stored first. If the run is not waiting yet, it reads the
  // stored decision when it gets there.
  if (row.missionId) {
    const mission = await getMission(row.missionId);
    await signalApproval(
      mission?.runId ?? null,
      input.approvalId,
      {
        decision: input.decision,
        note: input.note,
      },
      row.missionId
    ).catch(() => undefined);
  }
  // An approved knowledge change takes effect now. Nothing else runs on approval:
  // the agent checks the decision and acts itself.
  if (row.action === "knowledge_update" && input.decision === "approved") {
    await applyKnowledgeProposal(row.userId, row.payload);
  }
  // A payment or deletion queued by an event run has no mission to resume. Its
  // approval carries the call out, once, and records the result.
  if (!row.missionId && input.decision === "approved") {
    const { saveApprovalProvenance } = await import("@/lib/followups/approval");
    if (row.approvedBy !== "yed") {
      await saveApprovalProvenance({
        approvalId: row.id,
        approvedBy: "owner",
        mode: null,
        reason: "Approved by the owner.",
      });
    }
    const outcome = await carryOutApprovedCall(row);
    if (outcome) {
      const current = await getApproval(row.id);
      const note = [current?.decisionNote ?? row.decisionNote, outcome.note]
        .filter(Boolean)
        .join(" ");
      await noteApprovalOutcome(row.id, note);
      return {
        ...row,
        approvalReason:
          row.approvedBy === "yed"
            ? row.approvalReason
            : "Approved by the owner.",
        approvedBy: row.approvedBy === "yed" ? "yed" : "owner",
        carriedOut: outcome.ok,
        decisionNote: note,
      };
    }
  }
  if (!row.missionId && input.decision === "rejected") {
    const { markRecapFromApproval } = await import("@/lib/followups/recap");
    await markRecapFromApproval({
      approvalId: row.id,
      status: "skipped",
      userId: row.userId,
    });
  }
  return row;
}

async function carryOutApprovedCall(row: MissionApproval): Promise<{
  note: string;
  ok: boolean;
} | null> {
  const payload = row.payload as {
    body?: unknown;
    channel?: unknown;
    commitmentKey?: unknown;
    contact?: unknown;
    draft?: unknown;
    followupRecap?: unknown;
    input?: unknown;
    recipients?: unknown;
    sourceKey?: unknown;
    toolName?: unknown;
  } | null;
  if (
    typeof payload?.toolName === "string" &&
    (payload.toolName === "GMAIL_SEND_EMAIL" ||
      payload.toolName === "OUTLOOK_SEND_EMAIL")
  ) {
    const { sendApprovedFollowup } = await import("@/lib/followups/send");
    const { markRecapFromApproval } = await import("@/lib/followups/recap");
    const outcome = await sendApprovedFollowup({
      approvalId: row.id,
      userId: row.userId,
    });
    if (
      outcome.status === "sent" &&
      typeof payload.commitmentKey === "string"
    ) {
      const { recordChaseSent } = await import("@/lib/followups/chase");
      await recordChaseSent({
        commitmentKey: payload.commitmentKey,
        userId: row.userId,
      });
    }
    if (payload.followupRecap === true) {
      await markRecapFromApproval({
        approvalId: row.id,
        status:
          outcome.status === "sent"
            ? "sent"
            : outcome.status === "unknown"
              ? "failed"
              : "failed",
        userId: row.userId,
      });
    }
    if (outcome.status === "sent") {
      return { note: "Sent.", ok: true };
    }
    if (outcome.status === "unknown") {
      return {
        note: "The send result is unknown. It was not repeated. Check the mail app before sending again.",
        ok: false,
      };
    }
    return {
      note: outcome.error ?? "The message was not sent.",
      ok: false,
    };
  }
  if (typeof payload?.toolName !== "string") {
    // Follow-up drafts with no mail send stay an owner task.
    if (
      (row.action === "send_followup" || row.action === "place_call") &&
      (typeof payload?.draft === "string" ||
        typeof payload?.contact === "string" ||
        typeof payload?.body === "string")
    ) {
      const recipients = Array.isArray(payload.recipients)
        ? payload.recipients
            .map((item) =>
              item && typeof item === "object" && "address" in item
                ? String((item as { address: unknown }).address)
                : ""
            )
            .filter(Boolean)
        : [];
      const contact =
        recipients[0] ||
        (typeof payload.contact === "string" && payload.contact.trim()
          ? payload.contact.trim()
          : "the named contact");
      const draft =
        (typeof payload.body === "string" && payload.body.trim()
          ? payload.body.trim()
          : null) ||
        (typeof payload.draft === "string" && payload.draft.trim()
          ? payload.draft.trim()
          : row.summary);
      await createTask({
        description: draft,
        idempotencyKey: `approval:${row.id}:owner-send`,
        title: `Send this follow-up to ${contact}`.slice(0, 200),
        userId: row.userId,
      });
      const { markRecapFromApproval } = await import("@/lib/followups/recap");
      if (payload.followupRecap === true) {
        await markRecapFromApproval({
          approvalId: row.id,
          status: "owner_task",
          userId: row.userId,
        });
      }
      return {
        note: `Approved, added a task for you to send it to ${contact}. Nothing was sent automatically.`,
        ok: false,
      };
    }
    return null;
  }
  // Calls and meeting joins are queued by sub-agents too, so an approved one runs
  // from here with the same tools the agent would have used.
  const tools: ToolSet = {
    ...(await getAppsAgentTools(row.userId)),
    ...nativeMissionTools(
      row.userId,
      (await getUserTimeZone(row.userId)) ?? "UTC"
    ),
  };
  const tool = tools[payload.toolName];
  if (!tool?.execute) {
    return {
      note: "Not carried out: that app is no longer connected.",
      ok: false,
    };
  }
  try {
    await tool.execute(
      payload.input as never,
      {
        messages: [],
        toolCallId: row.id,
      } as never
    );
    return { note: "Carried out.", ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    return {
      note: `Not carried out: ${message.slice(0, 300)}`,
      ok: false,
    };
  }
}
