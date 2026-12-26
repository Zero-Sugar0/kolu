import { logDecision } from "@/lib/decisions/audit";
import { decide, predicateProbability } from "@/lib/decisions/client";
import {
  decisionModelId,
  isDecisionsEnabled,
  isDecisionsShadowMode,
} from "@/lib/decisions/config";
import { checkSafety } from "@/lib/decisions/safety-guard";
import { EVENT_IGNORE_MIN } from "@/lib/decisions/thresholds";
import type { DecisionContext } from "@/lib/decisions/types";

export type EventTriageResult = {
  skip: boolean;
  reason: string;
};

const CONTINUE: EventTriageResult = {
  reason: "Continue with the normal event run.",
  skip: false,
};

export async function triageEvent(
  input: DecisionContext & {
    payload: unknown;
    source: string;
    triggerSlug: string;
  }
): Promise<EventTriageResult> {
  if (!isDecisionsEnabled()) {
    return CONTINUE;
  }

  const state = [
    `Source: ${input.source}`,
    `Trigger: ${input.triggerSlug}`,
    `Payload: ${JSON.stringify(input.payload ?? {}).slice(0, 6000)}`,
  ].join("\n");

  const safety = await checkSafety(state, input);
  if (safety.blocked && !isDecisionsShadowMode()) {
    logDecision({
      ...input,
      confidence: safety.injectionProbability,
      kind: "event_triage",
      metadata: { triggerSlug: input.triggerSlug },
      modelId: decisionModelId(),
      outcome: "blocked_injection",
    });
    return {
      reason: "Inbound event looked like prompt injection.",
      skip: true,
    };
  }

  const result = await decide({
    questions: [
      {
        instructions:
          "Is this event actionable work the business agent should handle now?",
        name: "actionable",
        type: "predicate",
      },
      {
        choices: [
          { description: "Needs a full agent run.", value: "act" },
          { description: "FYI, no action needed.", value: "fyi" },
          { description: "Ignore this event.", value: "ignore" },
          { description: "Spam or noise.", value: "spam" },
        ],
        instructions: "How should this inbound event be triaged?",
        name: "triage",
        type: "choice",
      },
      {
        instructions: "How urgent is this event?",
        levels: [{ label: "low" }, { label: "medium" }, { label: "high" }],
        name: "urgency",
        type: "score",
      },
    ],
    state,
  });

  if (!result.ok) {
    logDecision({
      ...input,
      kind: "event_triage",
      latencyMs: result.latencyMs,
      metadata: { error: result.error, triggerSlug: input.triggerSlug },
      modelId: decisionModelId(),
      outcome: "fail_open",
    });
    return CONTINUE;
  }

  const { triage } = result.answers;
  const ignoreLike =
    triage?.type === "choice" &&
    (triage.choice === "ignore" ||
      triage.choice === "spam" ||
      triage.choice === "fyi");
  const confidence = triage?.type === "choice" ? triage.confidence : 0;
  const actionable = predicateProbability(result, "actionable");
  const skip =
    Boolean(ignoreLike) &&
    confidence >= EVENT_IGNORE_MIN &&
    (actionable === null || actionable <= 1 - EVENT_IGNORE_MIN);

  logDecision({
    ...input,
    confidence,
    kind: "event_triage",
    latencyMs: result.latencyMs,
    metadata: {
      actionable,
      choice: triage?.type === "choice" ? triage.choice : null,
      triggerSlug: input.triggerSlug,
    },
    modelId: result.modelId,
    outcome: skip ? "skip" : "run",
    probabilities: triage?.type === "choice" ? triage.probabilities : null,
  });

  if (isDecisionsShadowMode() || !skip) {
    return CONTINUE;
  }

  return {
    reason: `High-confidence ${triage?.type === "choice" ? triage.choice : "ignore"}.`,
    skip: true,
  };
}
