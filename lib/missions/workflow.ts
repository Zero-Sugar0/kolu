import { createHook, sleep } from "workflow";
import {
  type ApprovalDecision,
  isTerminal,
  type MissionSignal,
  missionApprovalToken,
  missionSignalToken,
  parseMissionRules,
} from "@/lib/missions/rules";
import {
  beginCycleStep,
  executeApprovedActionStep,
  expireApprovalStep,
  loadMissionStep,
  markWaitingStep,
  missionStatusStep,
  notifyStep,
  readApprovalStep,
  recordEventStep,
  runCycleStep,
  setStatusStep,
} from "@/lib/missions/steps";

// A mission is one durable run that loops: plan a cycle, wait for the next one,
// repeat. Pause and resume do not end the run. A paused run waits on its signal
// hook with no timer, so it costs nothing until the owner resumes it. Stop
// cancels the run from the outside.
export async function missionWorkflow(missionId: string) {
  "use workflow";

  await recordEventStep(missionId, "started", "Mission started.");

  let cycle = 1;
  while (true) {
    // biome-ignore lint/performance/noAwaitInLoops: each step depends on the one before
    const current = await loadMissionStep(missionId);
    if (!current) {
      return { missionId, status: "missing" as const };
    }
    if (isTerminal(current.status)) {
      return { missionId, status: current.status };
    }
    if (current.status === "paused") {
      await waitWhilePaused(missionId);
      continue;
    }

    const rules = parseMissionRules(current.rules);
    if (cycle > rules.maxCycles) {
      return finish(missionId, "Reached the cycle limit set in the rules.");
    }

    const status = await beginCycleStep(missionId, cycle);
    if (!status || isTerminal(status) || status === "paused") {
      continue;
    }

    const result = await runCycleStep(missionId, cycle);
    if (result.done) {
      return finish(missionId, `Goal reached. ${result.summary}`);
    }

    // Approvals are handled in the order they were queued.
    for (const approvalId of result.approvalIds) {
      // biome-ignore lint/performance/noAwaitInLoops: approvals wait for the owner one at a time
      await handleApproval(missionId, approvalId);
    }

    await markWaitingStep(missionId);
    const signal = await waitForSignal(missionId, rules.cycleEveryHours);
    if (signal.type === "stop") {
      return finishStopped(missionId, signal.reason);
    }
    cycle += 1;
  }
}

async function finish(missionId: string, summary: string) {
  await setStatusStep(missionId, "completed");
  await recordEventStep(missionId, "completed", summary);
  await notifyStep(missionId, `Mission finished. ${summary}`);
  return { missionId, status: "completed" as const };
}

async function finishStopped(missionId: string, reason?: string) {
  await setStatusStep(missionId, "stopped");
  await recordEventStep(
    missionId,
    "stopped",
    reason ?? "Stopped by the owner."
  );
  return { missionId, status: "stopped" as const };
}

// Waits while the mission is paused. Returns when the owner resumes it, or when
// the mission ends.
async function waitWhilePaused(missionId: string) {
  let paused = true;
  while (paused) {
    // biome-ignore lint/performance/noAwaitInLoops: each check depends on the wait before it
    const status = await missionStatusStep(missionId);
    paused = status === "paused";
    if (paused) {
      await waitForSignal(missionId, null);
    }
  }
}

// One wait, either for the next cycle (with a timer) or for a resume (no timer).
// The status is read after the hook exists, so a change made just before the
// wait is not missed.
async function waitForSignal(
  missionId: string,
  cycleEveryHours: number | null
): Promise<MissionSignal> {
  using hook = createHook<MissionSignal>({
    token: missionSignalToken(missionId),
  });

  const status = await missionStatusStep(missionId);
  if (!status || isTerminal(status)) {
    return { reason: "Ended before the next cycle.", type: "stop" };
  }
  if (cycleEveryHours === null) {
    if (status !== "paused") {
      return { type: "wake" };
    }
    return hook.then((signal) => signal);
  }
  if (status === "paused") {
    return { type: "wake" };
  }
  return Promise.race([
    hook.then((signal) => signal),
    sleep(`${cycleEveryHours}h`).then(
      () => ({ type: "wake" }) as MissionSignal
    ),
  ]);
}

// Waits for the owner's decision on one approval, for up to 7 days. If the
// decision came in before the hook existed, the stored one is used.
async function handleApproval(missionId: string, approvalId: string) {
  const decision = await waitForApproval(approvalId);
  await recordEventStep(
    missionId,
    decision.decision === "approved" ? "approved" : "rejected",
    decision.note ?? `${decision.decision} by the owner.`,
    { approvalId }
  );
  if (decision.decision !== "approved") {
    return;
  }

  let outcome = await executeApprovedActionStep(approvalId);
  while (outcome.status === "held") {
    // biome-ignore lint/performance/noAwaitInLoops: held actions retry one at a time
    await waitWhilePaused(missionId);
    outcome = await executeApprovedActionStep(approvalId);
  }
}

async function waitForApproval(approvalId: string): Promise<ApprovalDecision> {
  using hook = createHook<ApprovalDecision>({
    token: missionApprovalToken(approvalId),
  });

  const existing = await readApprovalStep(approvalId);
  if (existing.status !== "pending") {
    return {
      decision: existing.status === "approved" ? "approved" : "rejected",
      note: existing.decisionNote ?? undefined,
    };
  }

  const result = await Promise.race([
    hook.then((decision) => ({ decision, kind: "decision" as const })),
    sleep("7d").then(() => ({ kind: "timeout" as const })),
  ]);

  if (result.kind === "timeout") {
    await expireApprovalStep(approvalId);
    return {
      decision: "rejected",
      note: "Expired after 7 days with no decision.",
    };
  }
  return result.decision;
}
