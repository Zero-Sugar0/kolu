import { logDecision } from "@/lib/decisions/audit";
import { decide, predicateProbability } from "@/lib/decisions/client";
import {
  decisionModelId,
  isDecisionsEnabled,
  isDecisionsShadowMode,
} from "@/lib/decisions/config";
import { prepareDecisionState } from "@/lib/decisions/context";
import {
  MISSION_COMPLETE_MAX_REJECTS,
  MISSION_COMPLETE_MIN,
} from "@/lib/decisions/thresholds";
import type { DecisionContext } from "@/lib/decisions/types";

export type MissionCompleteVerdict = {
  allow: boolean;
  reason: string;
};

export async function checkMissionComplete(
  input: DecisionContext & {
    goal: string;
    history: string;
    plan: string;
    rejectCount: number;
    summary: string;
  }
): Promise<MissionCompleteVerdict> {
  if (!isDecisionsEnabled()) {
    return { allow: true, reason: "Decisions are off." };
  }
  if (input.rejectCount >= MISSION_COMPLETE_MAX_REJECTS) {
    return {
      allow: true,
      reason:
        "Completion was checked several times without a confident yes, so the mission may finish.",
    };
  }

  const prepared = prepareDecisionState(
    [
      `Goal:\n${input.goal}`,
      `Plan:\n${input.plan}`,
      `Delivered summary:\n${input.summary}`,
      `Recent history:\n${input.history}`,
    ].join("\n\n"),
    8000
  );

  const result = await decide({
    longContext: prepared.longContext,
    questions: [
      {
        instructions:
          "Did the delivered work satisfy the mission goal and the completed plan? Answer yes only if the goal and every finished plan step are actually done.",
        name: "complete",
        type: "predicate",
      },
    ],
    state: prepared.state,
  });

  const probability = predicateProbability(result, "complete");
  logDecision({
    ...input,
    confidence: probability,
    kind: "predicate",
    latencyMs: result.latencyMs,
    metadata: { rejectCount: input.rejectCount },
    modelId: result.ok ? result.modelId : decisionModelId(),
    outcome:
      probability !== null && probability >= MISSION_COMPLETE_MIN
        ? "matched"
        : result.ok
          ? "uncertain"
          : "fail_open",
  });

  if (isDecisionsShadowMode()) {
    return { allow: true, reason: "Shadow mode logs the check only." };
  }
  if (probability === null) {
    return {
      allow: true,
      reason: "Jev was unavailable, so the mission may finish.",
    };
  }
  if (probability >= MISSION_COMPLETE_MIN) {
    return { allow: true, reason: "Jev is confident the goal was delivered." };
  }
  return {
    allow: false,
    reason: `Jev is not confident the goal and plan were delivered (${probability.toFixed(2)}). Keep working.`,
  };
}
