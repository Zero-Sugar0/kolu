import { randomUUID } from "node:crypto";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import {
  chargeCredits,
  creditStatus,
  releaseCredits,
  reserveCredits,
  stepCreditsFor,
} from "@/lib/billing/credits";
import { getUserTimeZone } from "@/lib/business/store";
import { isHarmlessApproval } from "@/lib/missions/approval-copy";
import {
  approvalDecisionEventSummary,
  isPermissionOnlyApproval,
} from "@/lib/missions/approval-feedback";
import { minutesUntilRetry } from "@/lib/missions/credit-wait";
import {
  nextCycleAttempt,
  shouldReplaySavedCycle,
} from "@/lib/missions/cycle-replay";
import { nativeMissionTools } from "@/lib/missions/native-tools";
import { notifyOwner } from "@/lib/missions/notify";
import {
  type CycleResult,
  missionRuntimeModelId,
  planCycle,
} from "@/lib/missions/planner";
import {
  approvalDeadline,
  isTerminal,
  type MissionStatus,
  nextApprovalWait,
  parseMissionRules,
  quietMinutesRemaining,
} from "@/lib/missions/rules";
import { isSameMissionRun } from "@/lib/missions/run-id";
import { startMissionRun } from "@/lib/missions/signals";
import {
  beginCycle,
  claimApprovalForSend,
  claimCycleBilling,
  decideApproval,
  findMissionEventByKind,
  finishApprovalSend,
  getApproval,
  getMission,
  listCycleApprovalIds,
  listMissionEvents,
  markCycleCharged,
  markCycleReleased,
  markCycleReserved,
  markCycleUsageRecorded,
  markWaiting,
  recordMissionEvent,
  setMissionStatus,
  setRunId,
} from "@/lib/missions/store";
import { recordUsage } from "@/lib/usage/usage";

// Steps run with full Node.js access and retry on failure. Each one is a small
// read or write, so a retry does not leave half a change behind.

export async function loadMissionStep(missionId: string) {
  const row = await getMission(missionId);
  if (!row) {
    return null;
  }
  return {
    rules: row.rules,
    runId: row.runId,
    status: row.status as MissionStatus,
    userId: row.userId,
  };
}

export async function missionStatusStep(missionId: string) {
  const row = await getMission(missionId);
  return row?.status ?? null;
}

export async function recordEventStep(
  missionId: string,
  kind: string,
  summary: string,
  data?: Record<string, unknown>
) {
  if (kind === "completed") {
    const { events } = await listMissionEvents(missionId, { limit: 100 });
    if (events.some((event) => event.kind === "completed")) {
      return;
    }
  }
  await recordMissionEvent({ data, kind, missionId, summary });
}

export async function setStatusStep(
  missionId: string,
  status: MissionStatus,
  extra: { cycles?: number; lastError?: string | null } = {}
) {
  const changed = await setMissionStatus(missionId, status, extra);
  return changed;
}

export async function beginCycleStep(
  missionId: string,
  cycle: number,
  runId: string
) {
  const status = await beginCycle(missionId, cycle, runId);
  return status ?? null;
}

// Whether a mission may run now. A paused mission waits for resume. A mission in
// quiet hours waits for them to end. Anything else is clear to run.
export async function clearanceStep(missionId: string) {
  const row = await getMission(missionId);
  if (
    !row ||
    row.status === "stopped" ||
    row.status === "completed" ||
    row.status === "failed"
  ) {
    return { clear: true, paused: false, quietMinutes: 0 };
  }
  if (row.status === "paused") {
    return { clear: false, paused: true, quietMinutes: 0 };
  }
  const rules = parseMissionRules(row.rules);
  const quietMinutes = quietMinutesRemaining(new Date(), rules.quietHours);
  if (quietMinutes > 0) {
    await recordMissionEvent({
      kind: "quiet",
      missionId,
      summary: `Quiet hours are on. Holding until they end, about ${Math.ceil(quietMinutes / 60)}h from now.`,
    });
    return { clear: false, paused: false, quietMinutes };
  }
  return { clear: true, paused: false, quietMinutes: 0 };
}

export async function markWaitingStep(missionId: string) {
  await markWaiting(missionId);
}

// A cycle that could not run for lack of credits or a plan. The workflow waits for
// blockedWaitMinutes (computed here so replay stays deterministic) and then runs
// the cycle again.
export type CycleStepResult = CycleResult & {
  blocked?: true;
  blockedWaitMinutes?: number;
  resetsAt?: string | null;
};

function uniqueIds(ids: string[]): string[] {
  return [...new Set(ids)];
}

async function recoverApprovalIds(
  missionId: string,
  cycle: number,
  known: string[]
): Promise<string[]> {
  const recovered = await listCycleApprovalIds(missionId, cycle);
  return uniqueIds([...known, ...recovered]);
}

function cycleResultFromEvent(
  data: Record<string, unknown> | null
): CycleStepResult | null {
  if (!data) {
    return null;
  }
  const approvalIds = Array.isArray(data.approvalIds)
    ? data.approvalIds.filter((id): id is string => typeof id === "string")
    : [];
  return {
    approvalIds,
    done: data.done === true,
    modelSteps: typeof data.modelSteps === "number" ? data.modelSteps : 0,
    retryWaitMinutes:
      typeof data.retryWaitMinutes === "number"
        ? data.retryWaitMinutes
        : undefined,
    stalled: data.stalled === true,
    summary: typeof data.summary === "string" ? data.summary : "",
  };
}

function cycleAttemptFromEvent(data: Record<string, unknown> | null): number {
  return typeof data?.attempt === "number" && data.attempt > 0
    ? data.attempt
    : 1;
}

// Runs one planning cycle. Transient errors throw so the workflow can retry
// once. Completed tool calls replay from the action log, queued approvals are
// recovered by cycle key, and credits are charged once per cycle.
export async function runCycleStep(
  missionId: string,
  cycle: number
): Promise<CycleStepResult> {
  const mission = await getMission(missionId);
  if (!mission) {
    return {
      approvalIds: [],
      done: true,
      modelSteps: 0,
      summary: "Mission not found.",
    };
  }
  // A late or duplicate delivery after completion must not plan, write, or notify.
  if (isTerminal(mission.status as MissionStatus)) {
    const savedEvent = await findMissionEventByKind(missionId, "cycle", cycle);
    const saved = cycleResultFromEvent(savedEvent?.data ?? null);
    if (saved) {
      return {
        ...saved,
        approvalIds: await recoverApprovalIds(
          missionId,
          cycle,
          saved.approvalIds
        ),
      };
    }
    return {
      approvalIds: [],
      done: mission.status === "completed",
      modelSteps: 0,
      summary: "",
    };
  }

  const savedEvent = await findMissionEventByKind(missionId, "cycle", cycle);
  const saved = cycleResultFromEvent(savedEvent?.data ?? null);
  // A finished cycle is replayed on a crash retry. A stall retry saved a wait,
  // so the next call after that wait must run the planner again.
  if (saved && shouldReplaySavedCycle(saved)) {
    return {
      ...saved,
      approvalIds: await recoverApprovalIds(
        missionId,
        cycle,
        saved.approvalIds
      ),
    };
  }
  const attempt = nextCycleAttempt({
    attempt: cycleAttemptFromEvent(savedEvent?.data ?? null),
    retryWaitMinutes: saved?.retryWaitMinutes,
  });

  try {
    const { events } = await listMissionEvents(missionId, { limit: 15 });
    // Reserved before the plan runs, atomically, so cycles cannot overspend. Refused
    // without an active plan or with no credits left. The workflow waits for the reset
    // (or a daily look, without a plan) and then runs this cycle again.
    // Reserve one model step up front, so a cycle starts only if its model can run at all.
    // The rest of the cycle is charged after its steps have run.
    const perStep = stepCreditsFor(missionRuntimeModelId(mission.modelId));
    if (perStep <= 0) {
      throw new Error(
        "The mission's model has no credit tier, so it cannot run."
      );
    }

    let billing = await claimCycleBilling({
      attempt,
      cycle,
      missionId,
    });
    if (billing.reserved <= 0 && !billing.charged && !billing.released) {
      const reservation = await reserveCredits({
        credits: perStep,
        userId: mission.userId,
      });
      if (!reservation.ok) {
        const status = await creditStatus(mission.userId);
        const resetsAt = status.resetsAt?.toISOString() ?? null;
        await recordMissionEvent({
          kind: "error",
          missionId,
          summary: status.plan
            ? `Cycle ${cycle} paused: chat credits are used up. It resumes when they reset.`
            : `Cycle ${cycle} paused: there is no active plan. It resumes once you subscribe.`,
        });
        return {
          approvalIds: [],
          blocked: true,
          blockedWaitMinutes: minutesUntilRetry(resetsAt, Date.now()),
          done: false,
          modelSteps: 0,
          resetsAt,
          summary: "",
        };
      }
      await markCycleReserved({
        attempt,
        cycle,
        missionId,
        periodStart: reservation.periodStart,
        reserved: perStep,
      });
      billing = {
        ...billing,
        periodStart: reservation.periodStart,
        reserved: perStep,
      };
    }
    if (billing.reserved <= 0 || !billing.periodStart) {
      throw new Error("Cycle billing was claimed without a reservation.");
    }

    let result: CycleResult;
    try {
      result = await planCycle({ cycle, events, mission });
    } catch (error) {
      if (!billing.charged && billing.periodStart) {
        const released = await markCycleReleased({
          attempt,
          cycle,
          missionId,
        });
        if (released) {
          await releaseCredits({
            credits: billing.reserved,
            periodStart: billing.periodStart,
            userId: mission.userId,
          });
        }
      }
      throw error;
    }

    result = {
      ...result,
      approvalIds: await recoverApprovalIds(
        missionId,
        cycle,
        result.approvalIds
      ),
    };

    if (!billing.charged && billing.periodStart) {
      const claimedCharge = await markCycleCharged({
        attempt,
        cycle,
        missionId,
      });
      if (claimedCharge) {
        // Each model step costs its tier. The first step is already reserved.
        const extra = perStep * Math.max(1, result.modelSteps) - perStep;
        await chargeCredits({
          credits: extra,
          periodStart: billing.periodStart,
          userId: mission.userId,
        });
      }
    }
    if (
      await markCycleUsageRecorded({
        attempt,
        cycle,
        missionId,
      })
    ) {
      await recordUsage({
        kind: "mission_cycle",
        quantity: 1,
        userId: mission.userId,
      });
    }

    await recordMissionEvent({
      data: {
        approvalIds: result.approvalIds,
        attempt,
        cycle,
        done: result.done,
        modelSteps: result.modelSteps,
        retryWaitMinutes: result.retryWaitMinutes,
        stalled: result.stalled === true,
        summary: result.summary,
      },
      kind: "cycle",
      missionId,
      summary: `Cycle ${cycle}: ${result.summary || "No update this cycle."}`,
    });
    // The finish step sends the one completion notice. A cycle summary here
    // would ping the owner twice for the same ending.
    if (result.summary && !result.done) {
      await notifyOwner({
        missionId,
        text: `Cycle ${cycle} of ${mission.title}: ${result.summary}`,
        userId: mission.userId,
      });
    }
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
      summary: `Cycle ${cycle} failed and will be retried: ${message.slice(0, 300)}`,
    }).catch(() => undefined);
    throw error;
  }
}

// Continues a long mission in a new run, from the next cycle. The new run id is saved
// first, so if the trigger fails the mission is left with a run id that has no workflow,
// which the watchdog reports. The step never retries, so two runs cannot start.
export async function continueMissionStep(
  missionId: string,
  nextCycle: number
) {
  const runId = `mission-${missionId}-c${nextCycle}-${randomUUID()}`;
  await setRunId(missionId, runId);
  try {
    await startMissionRun(missionId, { runId, startCycle: nextCycle });
  } catch (error) {
    // The saved run id has no workflow yet, so the watchdog finds it as an orphan and
    // starts it again. Failing this step would mark a healthy mission failed.
    console.error("[mission] continuation could not be triggered", {
      error,
      missionId,
    });
    return runId;
  }
  try {
    await recordMissionEvent({
      kind: "note",
      missionId,
      summary: `Continued in a new run from cycle ${nextCycle}.`,
    });
  } catch (error) {
    console.error("[mission] continuation note not recorded", {
      error,
      missionId,
    });
  }
  return runId;
}

export async function notifyStep(missionId: string, text: string) {
  const mission = await getMission(missionId);
  if (!mission) {
    return;
  }
  if (text.startsWith("Mission finished.")) {
    const { events } = await listMissionEvents(missionId, { limit: 100 });
    if (
      events.some(
        (event) =>
          event.kind === "notify" &&
          event.summary.startsWith("Mission finished.")
      )
    ) {
      return;
    }
  }
  await notifyOwner({ missionId, text, userId: mission.userId });
}

// Runs an approved action. Held while the mission is paused, so the owner's
// pause is respected even after they approve.
// Called when an approval could not be claimed. A row still marked "sending" means an
// earlier run stopped after the send began. It is marked unknown and never sent again.
export async function resolveUnclaimedApproval(
  approvalId: string,
  mission: { id: string; title: string; userId: string },
  toolName: string
) {
  const current = await getApproval(approvalId);
  if (current?.status !== "sending") {
    return { status: "skipped" as const };
  }
  await finishApprovalSend(
    approvalId,
    "unknown",
    "The send was interrupted and may or may not have happened. It was not repeated."
  );
  await notifyOwner({
    missionId: mission.id,
    text: `${mission.title}: ${toolName || "An approved action"} was interrupted, so it was not repeated. Check the app before doing it again.`,
    userId: mission.userId,
  });
  return { status: "unknown" as const };
}

export async function executeApprovedActionStep(approvalId: string) {
  const approval = await getApproval(approvalId);
  // An approval the agent requested outside a mission has no run to resume here.
  if (!approval?.missionId) {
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
  const payload = (approval.payload ?? {}) as {
    contact?: string | null;
    input?: unknown;
    recipients?: unknown;
    toolName?: string;
  };
  // A permission request from approvalRequest has no tool to run. Record the
  // grant and leave the row approved, so the next cycle can act on it.
  if (isPermissionOnlyApproval(payload)) {
    await recordMissionEvent({
      data: { approvalId },
      kind: "approved",
      missionId: mission.id,
      summary: `Permission granted: ${approval.summary.slice(0, 200)}`,
    });
    return { status: "granted" as const };
  }

  if (
    mission.status === "paused" ||
    quietMinutesRemaining(
      new Date(),
      parseMissionRules(mission.rules).quietHours
    ) > 0
  ) {
    return { status: "held" as const };
  }

  const toolName = payload.toolName ?? "";
  const rules = parseMissionRules(mission.rules);
  const tools = {
    ...(await getAppsAgentTools(mission.userId)),
    ...nativeMissionTools(
      mission.userId,
      rules.quietHours?.timeZone ??
        (await getUserTimeZone(mission.userId)) ??
        "UTC",
      mission.id
    ),
  };
  const tool = tools[toolName];

  // Claim the approval before sending. If it is no longer "approved", it was already
  // sent or is being sent. A "sending" row here means an earlier run stopped after the
  // send began, so it is marked unknown and never sent again.
  const claimed = await claimApprovalForSend(approvalId);
  if (!claimed) {
    return resolveUnclaimedApproval(approvalId, mission, toolName);
  }

  if (toolName === "GMAIL_SEND_EMAIL" || toolName === "OUTLOOK_SEND_EMAIL") {
    const { executeMissionMailSend, recipientsFromMailPayload } = await import(
      "@/lib/followups/send"
    );
    const input =
      payload.input && typeof payload.input === "object"
        ? (payload.input as Record<string, unknown>)
        : {};
    const outcome = await executeMissionMailSend({
      payload: {
        body: typeof input.body === "string" ? input.body : approval.summary,
        channel: "email",
        input,
        recipients: recipientsFromMailPayload({
          contact: payload.contact,
          input,
          recipients: payload.recipients,
        }),
        sourceKey: approval.id,
        subject:
          typeof input.subject === "string" ? input.subject : "Follow-up",
        toolName,
      },
      userId: mission.userId,
    });
    if (outcome.status === "sent") {
      await finishApprovalSend(approvalId, "sent", "Sent.");
      await recordMissionEvent({
        data: { contact: payload.contact ?? null, toolName },
        kind: "sent",
        missionId: mission.id,
        summary: `Sent after approval: ${toolName}${payload.contact ? ` to ${payload.contact}` : ""}.`,
      });
      return { status: "done" as const };
    }
    await finishApprovalSend(
      approvalId,
      outcome.status === "unknown" ? "unknown" : "failed",
      outcome.error ?? "The approved send failed."
    );
    await recordMissionEvent({
      kind: "error",
      missionId: mission.id,
      summary:
        outcome.status === "unknown"
          ? `Approved ${toolName} may or may not have sent. It was not repeated.`
          : `Approved ${toolName} failed: ${(outcome.error ?? "unknown error").slice(0, 300)}`,
    });
    return {
      status:
        outcome.status === "unknown"
          ? ("unknown" as const)
          : ("failed" as const),
    };
  }

  if (!tool?.execute) {
    await finishApprovalSend(
      approvalId,
      "failed",
      "The approved tool is not available."
    );
    await recordMissionEvent({
      kind: "error",
      missionId: mission.id,
      summary: `Approved ${toolName || "action"} could not run: the tool is not available.`,
    });
    return { status: "failed" as const };
  }

  try {
    const result = await tool.execute(payload.input, {
      context: undefined,
      messages: [],
      toolCallId: approvalId,
    } as unknown as Parameters<NonNullable<typeof tool.execute>>[1]);
    const sendFailed =
      result &&
      typeof result === "object" &&
      (("error" in result &&
        typeof (result as { error?: unknown }).error === "string" &&
        (result as { error: string }).error.trim()) ||
        ("successful" in result &&
          (result as { successful?: unknown }).successful === false));
    if (sendFailed) {
      const message =
        typeof (result as { error?: unknown }).error === "string"
          ? (result as { error: string }).error
          : "The approved send failed.";
      await finishApprovalSend(approvalId, "failed", message.slice(0, 500));
      await recordMissionEvent({
        kind: "error",
        missionId: mission.id,
        summary: `Approved ${toolName} failed: ${message.slice(0, 300)}`,
      });
      return { status: "failed" as const };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    const sendAction =
      approval.action === "send_followup" ||
      approval.action === "send_outreach";
    await finishApprovalSend(
      approvalId,
      sendAction ? "unknown" : "failed",
      sendAction
        ? "The send result is unknown. It was not repeated."
        : message.slice(0, 500)
    );
    await recordMissionEvent({
      kind: "error",
      missionId: mission.id,
      summary: sendAction
        ? `Approved ${toolName} may or may not have sent. It was not repeated.`
        : `Approved ${toolName} failed: ${message.slice(0, 300)}`,
    });
    return { status: sendAction ? ("unknown" as const) : ("failed" as const) };
  }

  // The action has been sent. From here nothing may throw: a throw would retry this
  // step and send the action again. Record problems instead.
  await finishApprovalSend(approvalId, "sent").catch((error: unknown) =>
    console.error("[mission] could not mark approval sent", {
      approvalId,
      error,
    })
  );
  await recordMissionEvent({
    data: { contact: payload.contact ?? null, toolName },
    kind: "sent",
    missionId: mission.id,
    summary: `Sent after approval: ${toolName}${payload.contact ? ` to ${payload.contact}` : ""}.`,
  }).catch((error: unknown) =>
    console.error("[mission] could not record sent action", {
      approvalId,
      error,
    })
  );
  return { status: "done" as const };
}

export async function recordApprovalDecisionStep(
  missionId: string,
  approvalId: string,
  decision: { decision: string; note?: string }
) {
  const approval = await getApproval(approvalId);
  await recordMissionEvent({
    data: { approvalId },
    kind: decision.decision === "approved" ? "approved" : "rejected",
    missionId,
    summary: approvalDecisionEventSummary({
      decision: decision.decision,
      note: decision.note,
      summary: approval?.summary,
    }),
  });
}

export async function readApprovalStep(approvalId: string) {
  let row = await getApproval(approvalId);
  const payload = (row?.payload ?? {}) as {
    input?: unknown;
    toolName?: string;
  };
  if (
    row?.status === "pending" &&
    typeof payload.toolName === "string" &&
    isHarmlessApproval({ payload: payload.input, toolName: payload.toolName })
  ) {
    await decideApproval(approvalId, {
      decision: "approved",
      note: "This action does not need approval.",
    });
    row = await getApproval(approvalId);
  }
  return row
    ? { decisionNote: row.decisionNote, status: row.status }
    : { decisionNote: null, status: "expired" };
}

// Decides how long to wait before the owner's next check, or that the approval has
// expired. Computed in a step so the workflow stays deterministic on replay.
export async function approvalWaitStep(
  approvalId: string
): Promise<{ expired: true } | { expired: false; waitMinutes: number }> {
  const row = await getApproval(approvalId);
  if (row?.status !== "pending") {
    return { expired: true };
  }
  return nextApprovalWait(Date.now(), approvalDeadline(row).getTime());
}

export async function scanApprovalsStep(approvalIds: string[]) {
  const rows = await Promise.all(approvalIds.map((id) => getApproval(id)));
  return approvalIds.map((id, index) => {
    const row = rows[index];
    return {
      decisionNote: row?.decisionNote ?? null,
      id,
      status: row?.status ?? "expired",
    };
  });
}

export async function batchApprovalWaitStep(approvalIds: string[]) {
  const scans = await scanApprovalsStep(approvalIds);
  const pending = scans.filter((row) => row.status === "pending");
  if (pending.length === 0) {
    return {
      expired: true as const,
      expiredIds: [] as string[],
      waitMinutes: 1,
    };
  }
  const waits = await Promise.all(
    pending.map(async (row) => ({
      id: row.id,
      wait: await approvalWaitStep(row.id),
    }))
  );
  const expiredIds = waits
    .filter((item) => item.wait.expired)
    .map((item) => item.id);
  const open = waits.filter(
    (
      item
    ): item is { id: string; wait: { expired: false; waitMinutes: number } } =>
      !item.wait.expired
  );
  if (open.length === 0) {
    return { expired: true as const, expiredIds, waitMinutes: 1 };
  }
  return {
    expired: false as const,
    expiredIds,
    waitMinutes: Math.min(...open.map((item) => item.wait.waitMinutes)),
  };
}

// Sends the approval again to the owner's channel and records the reminder.
export async function remindApprovalStep(approvalId: string) {
  const row = await getApproval(approvalId);
  if (row?.status !== "pending") {
    return;
  }
  const { postApprovalCard } = await import("@/lib/channels/approvals");
  await postApprovalCard(row);
  const { markApprovalReminded } = await import("@/lib/missions/store");
  await markApprovalReminded(approvalId);
}

export async function expireApprovalStep(approvalId: string) {
  const { expireApproval } = await import("@/lib/missions/store");
  await expireApproval(approvalId);
}

// Called by the workflow's failure callback once every retry has failed, so
// the mission does not stay "active" with no run behind it.
// Marks the mission failed only when the run that failed is still its run. A replaced
// run's failure must not mark a healthy mission failed.
export async function failMissionStep(
  missionId: string,
  failedRunId: string,
  message: string
) {
  const row = await getMission(missionId);
  if (!row || isTerminal(row.status)) {
    return;
  }
  if (!isSameMissionRun(row.runId, failedRunId)) {
    console.warn("[mission] ignored failure from a replaced run", {
      failedRunId,
      missionId,
    });
    return;
  }
  await setMissionStatus(missionId, "failed", {
    lastError: message.slice(0, 500),
  });
  await notifyOwner({
    missionId,
    text: `The run failed after its retries and needs attention: ${message.slice(0, 300)}`,
    userId: row.userId,
  });
}
