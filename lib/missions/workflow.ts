import { createHook, sleep } from "workflow";
import {
  ACTION_CLASS,
  type ApprovalDecision,
  autonomyFor,
  checkQuota,
  isTerminal,
  type MissionRules,
  type MissionSignal,
  missionApprovalToken,
  missionSignalToken,
  parseMissionRules,
} from "@/lib/missions/rules";
import {
  createApprovalStep,
  expireApprovalStep,
  isStoppedStep,
  loadMissionStep,
  type MissionProposal,
  outboundUsageStep,
  readApprovalStep,
  recordEventStep,
  runCycleStep,
  setStatusStep,
} from "@/lib/missions/steps";

// A mission is one durable run. It loops: plan a cycle, then wait for the next
// cycle, a stop, or an owner decision. The wait is a durable hook plus a sleep,
// so a redeploy does not drop it, and a stop wakes it at once.
export async function missionWorkflow(missionId: string) {
  "use workflow";

  await recordEventStep(missionId, "started", "Mission started.");

  for (let cycle = 1; ; cycle += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: each cycle depends on the last one
    const current = await loadMissionStep(missionId);
    if (!current) {
      return { missionId, status: "missing" as const };
    }
    if (isTerminal(current.status)) {
      return { missionId, status: current.status };
    }
    // Rules are stored as JSON, so they are re-validated on every cycle.
    const rules = parseMissionRules(current.rules);
    if (cycle > rules.maxCycles) {
      await setStatusStep(missionId, "completed", { cycles: cycle - 1 });
      await recordEventStep(
        missionId,
        "completed",
        "Reached the cycle limit set in the rules."
      );
      return { missionId, status: "completed" as const };
    }

    const { proposals } = await runCycleStep(missionId, cycle);
    // Sequential on purpose: each proposal may wait for the owner in turn.
    for (const proposal of proposals) {
      // biome-ignore lint/performance/noAwaitInLoops: proposals are handled one at a time
      await handleProposal(missionId, current.userId, proposal, rules);
    }

    await setStatusStep(missionId, "waiting", { cycles: cycle });
    const signal = await waitForSignal(missionId, rules.cycleEveryHours);
    if (signal.type === "stop") {
      await setStatusStep(missionId, "stopped");
      await recordEventStep(
        missionId,
        "stopped",
        signal.reason ?? "Stopped by the owner."
      );
      return { missionId, status: "stopped" as const };
    }
    await setStatusStep(missionId, "active");
  }
}

// Waits for a signal or the next cycle. The stop check runs after the hook
// exists, so a stop that arrives just before the wait is not missed.
async function waitForSignal(
  missionId: string,
  cycleEveryHours: number
): Promise<MissionSignal> {
  using hook = createHook<MissionSignal>({
    token: missionSignalToken(missionId),
  });

  if (await isStoppedStep(missionId)) {
    return { reason: "Stopped before the next cycle.", type: "stop" };
  }

  return Promise.race([
    hook.then((signal) => signal),
    sleep(`${cycleEveryHours}h`).then(
      () => ({ type: "wake" }) as MissionSignal
    ),
  ]);
}

// Decides what to do with one proposed action, using the rules and quotas.
async function handleProposal(
  missionId: string,
  userId: string,
  proposal: MissionProposal,
  rules: MissionRules
) {
  const autonomy = autonomyFor(proposal.action, rules);
  if (autonomy === "never") {
    await recordEventStep(
      missionId,
      "blocked",
      `Refused: ${proposal.action} is never done by Kolu alone. ${proposal.summary}`
    );
    return;
  }

  const quota = checkQuota(
    proposal.action,
    await outboundUsageStep(missionId),
    rules
  );
  if (!quota.allowed) {
    await recordEventStep(missionId, "blocked", quota.reason, {
      action: proposal.action,
    });
    return;
  }

  if (autonomy === "auto") {
    if (ACTION_CLASS[proposal.action] === "ask") {
      // Outbound sending is not wired yet. Logged, not sent.
      await recordEventStep(
        missionId,
        "blocked",
        `Allowed by the rules, but sending is not connected yet (Phase 1): ${proposal.summary}`,
        { action: proposal.action }
      );
      return;
    }
    await recordEventStep(missionId, "done", proposal.summary, {
      action: proposal.action,
    });
    return;
  }

  const approval = await createApprovalStep({
    action: proposal.action,
    missionId,
    payload: { contact: proposal.contact, ...proposal.payload },
    summary: proposal.summary,
    userId,
  });
  await recordEventStep(missionId, "approval_requested", proposal.summary, {
    action: proposal.action,
    approvalId: approval.id,
  });

  const decision = await waitForApproval(approval.id);
  await recordEventStep(
    missionId,
    decision.decision === "approved" ? "approved" : "rejected",
    decision.note ?? `${decision.decision} by the owner.`,
    { approvalId: approval.id }
  );
}

// Waits up to 7 days for the owner. If the decision came in before the hook
// existed, the stored status is used instead.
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
