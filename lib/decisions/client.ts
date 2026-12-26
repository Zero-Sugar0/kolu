// Provider-agnostic System 1 client. Calls the Vercel AI Gateway OpenAI-compatible
// Decisions HTTP API so the model can change with DECISION_MODEL (Jev, Gemini
// Decision, OpenAI Decisions) without SDK coupling.

import { z } from "zod";
import {
  DECISIONS_GATEWAY_URL,
  decisionGatewayApiKey,
  decisionModelId,
  decisionTimeoutMs,
  isDecisionsEnabled,
} from "@/lib/decisions/config";
import { MAX_CHOICE_OPTIONS } from "@/lib/decisions/thresholds";
import type {
  ChoiceAnswer,
  DecideResult,
  DecisionAnswer,
  DecisionQuestion,
  PredicateAnswer,
  ScoreAnswer,
} from "@/lib/decisions/types";

const predicateAnswerSchema = z.object({
  name: z.string().nullable().optional(),
  probability: z.number().min(0).max(1),
  type: z.literal("predicate"),
});

const choiceAnswerSchema = z.object({
  choice: z.union([z.string(), z.boolean()]),
  confidence: z.number().min(0).max(1).optional(),
  name: z.string().nullable().optional(),
  probabilities: z
    .array(
      z.object({
        probability: z.number(),
        value: z.union([z.string(), z.boolean()]),
      })
    )
    .optional(),
  type: z.literal("choice"),
});

const scoreAnswerSchema = z.object({
  confidence: z.number().min(0).max(1).optional(),
  name: z.string().nullable().optional(),
  probabilities: z
    .array(
      z.object({
        label: z.string().optional(),
        probability: z.number(),
        value: z.number(),
      })
    )
    .optional(),
  score: z.number(),
  type: z.literal("score"),
});

const refusalAnswerSchema = z.object({
  name: z.string().nullable().optional(),
  type: z.literal("refusal"),
});

const responseSchema = z.object({
  answers: z.array(
    z.union([
      predicateAnswerSchema,
      choiceAnswerSchema,
      scoreAnswerSchema,
      refusalAnswerSchema,
    ])
  ),
  model: z.string().optional(),
});

export type DecisionTransport = (
  input: string,
  init: RequestInit
) => Promise<Response>;

let transport: DecisionTransport = (input, init) => fetch(input, init);

export function setDecisionTransportForTests(
  next: DecisionTransport | null
): void {
  transport = next ?? ((input, init) => fetch(input, init));
}

function skipped(error: string): DecideResult {
  return { error, latencyMs: 0, ok: false, skipped: true };
}

function failed(error: string, latencyMs: number): DecideResult {
  return { error, latencyMs, ok: false };
}

function asString(value: string | boolean): string {
  return typeof value === "string" ? value : String(value);
}

function normalizeAnswer(
  raw: z.infer<typeof responseSchema>["answers"][number],
  fallbackName: string
): DecisionAnswer | null {
  const name = raw.name && raw.name.length > 0 ? raw.name : fallbackName;
  if (raw.type === "predicate") {
    const answer: PredicateAnswer = {
      name,
      probability: raw.probability,
      type: "predicate",
    };
    return answer;
  }
  if (raw.type === "choice") {
    const probabilities = (raw.probabilities ?? []).map((entry) => ({
      probability: entry.probability,
      value: asString(entry.value),
    }));
    const choice = asString(raw.choice);
    const matched = probabilities.find((entry) => entry.value === choice);
    const answer: ChoiceAnswer = {
      choice,
      confidence: raw.confidence ?? matched?.probability ?? 0,
      name,
      probabilities,
      type: "choice",
    };
    return answer;
  }
  if (raw.type === "score") {
    const answer: ScoreAnswer = {
      confidence: raw.confidence ?? 0,
      name,
      probabilities: (raw.probabilities ?? []).map((entry) => ({
        label: entry.label ?? String(entry.value),
        probability: entry.probability,
        value: entry.value,
      })),
      score: raw.score,
      type: "score",
    };
    return answer;
  }
  return null;
}

function validateQuestions(questions: DecisionQuestion[]): string | null {
  if (questions.length === 0) {
    return "At least one question is required.";
  }
  const names = new Set<string>();
  for (const question of questions) {
    if (names.has(question.name)) {
      return `Duplicate question name: ${question.name}`;
    }
    names.add(question.name);
    if (question.type === "choice") {
      if (question.choices.length < 1) {
        return `Choice question ${question.name} needs at least one option.`;
      }
      if (question.choices.length > MAX_CHOICE_OPTIONS) {
        return `Choice question ${question.name} exceeds ${MAX_CHOICE_OPTIONS} options.`;
      }
    }
    if (question.type === "score" && question.levels.length < 2) {
      return `Score question ${question.name} needs at least two levels.`;
    }
  }
  return null;
}

export async function decide(input: {
  questions: DecisionQuestion[];
  state: string;
}): Promise<DecideResult> {
  if (!isDecisionsEnabled()) {
    return skipped("disabled");
  }

  const invalid = validateQuestions(input.questions);
  if (invalid) {
    return failed(invalid, 0);
  }

  const apiKey = decisionGatewayApiKey();
  if (!apiKey) {
    return failed("AI_GATEWAY_API_KEY is not configured.", 0);
  }

  const modelId = decisionModelId();
  const timeoutMs = decisionTimeoutMs();
  const started = Date.now();

  try {
    const response = await transport(DECISIONS_GATEWAY_URL, {
      body: JSON.stringify({
        input: input.state,
        model: modelId,
        providerOptions: { gateway: { zeroDataRetention: true } },
        questions: input.questions,
      }),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      method: "POST",
      signal: AbortSignal.timeout(timeoutMs),
    });

    const latencyMs = Date.now() - started;
    if (!response.ok) {
      return failed(`Decisions API returned ${response.status}.`, latencyMs);
    }

    const json: unknown = await response.json();
    const parsed = responseSchema.safeParse(json);
    if (!parsed.success) {
      return failed("Decisions API returned an unexpected body.", latencyMs);
    }

    const answers: Record<string, DecisionAnswer> = {};
    for (const [index, raw] of parsed.data.answers.entries()) {
      const fallback = input.questions.at(index)?.name ?? `q${index}`;
      const normalized = normalizeAnswer(raw, fallback);
      if (!normalized) {
        return failed("A decision question was refused.", latencyMs);
      }
      answers[normalized.name] = normalized;
    }

    return {
      answers,
      latencyMs,
      modelId: parsed.data.model ?? modelId,
      ok: true,
    };
  } catch (error) {
    const latencyMs = Date.now() - started;
    const message =
      error instanceof Error ? error.message : "Decision request failed.";
    return failed(message, latencyMs);
  }
}

export function predicateProbability(
  result: DecideResult,
  name: string
): number | null {
  if (!result.ok) {
    return null;
  }
  const answer = result.answers[name];
  return answer?.type === "predicate" ? answer.probability : null;
}
