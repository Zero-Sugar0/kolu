import { logDecision } from "@/lib/decisions/audit";
import { decide, predicateProbability } from "@/lib/decisions/client";
import {
  decisionModelId,
  isDecisionsEnabled,
  isDecisionsShadowMode,
} from "@/lib/decisions/config";
import { prepareDecisionState } from "@/lib/decisions/context";
import { checkSafety } from "@/lib/decisions/safety-guard";
import {
  EVENT_IGNORE_MIN,
  EVENT_LOW_VALUE_MIN,
  EVENT_URGENT_MIN,
} from "@/lib/decisions/thresholds";
import type { DecisionContext } from "@/lib/decisions/types";

export type EventTriageResult = {
  reason: string;
  skip: boolean;
  urgent: boolean;
};

const CONTINUE: EventTriageResult = {
  reason: "Continue with the normal event run.",
  skip: false,
  urgent: false,
};

function urgencyScore(result: {
  answers: Record<string, { score?: number; type: string }>;
  ok: boolean;
}): number | null {
  if (!result.ok) {
    return null;
  }
  const answer = result.answers.urgency;
  return answer?.type === "score" && typeof answer.score === "number"
    ? answer.score
    : null;
}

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

  const rawState = [
    `Source: ${input.source}`,
    `Trigger: ${input.triggerSlug}`,
    `Payload: ${JSON.stringify(input.payload ?? {})}`,
  ].join("\n");
  const prepared = prepareDecisionState(rawState, 6000);

  const safety = await checkSafety(prepared.state, input);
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
      urgent: false,
    };
  }

  const result = await decide({
    longContext: prepared.longContext,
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
    state: prepared.state,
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
  const urgency = urgencyScore(result);
  const urgent = urgency !== null && urgency >= EVENT_URGENT_MIN;
  const lowValue = urgency !== null && urgency <= EVENT_LOW_VALUE_MIN;
  const skipIgnore =
    Boolean(ignoreLike) &&
    confidence >= EVENT_IGNORE_MIN &&
    (actionable === null || actionable <= 1 - EVENT_IGNORE_MIN);
  const skipLowValue =
    lowValue &&
    (actionable === null || actionable <= 1 - EVENT_IGNORE_MIN) &&
    triage?.type === "choice" &&
    triage.choice !== "act";
  const skip = !urgent && (skipIgnore || skipLowValue);

  logDecision({
    ...input,
    confidence,
    kind: "event_triage",
    latencyMs: result.latencyMs,
    metadata: {
      actionable,
      choice: triage?.type === "choice" ? triage.choice : null,
      triggerSlug: input.triggerSlug,
      urgency,
    },
    modelId: result.modelId,
    outcome: skip ? "skip" : "run",
    probabilities: triage?.type === "choice" ? triage.probabilities : null,
  });

  if (isDecisionsShadowMode() || !skip) {
    return {
      reason: urgent
        ? "Urgent event. Run promptly."
        : "Continue with the normal event run.",
      skip: false,
      urgent,
    };
  }

  return {
    reason: `High-confidence ${triage?.type === "choice" ? triage.choice : "ignore"}.`,
    skip: true,
    urgent: false,
  };
}
