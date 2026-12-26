export const APPROVAL_MODES = ["always_ask", "approve_for_me", "auto"] as const;

export type ApprovalMode = (typeof APPROVAL_MODES)[number];

export const DEFAULT_APPROVAL_MODE: ApprovalMode = "always_ask";

export function isApprovalMode(value: unknown): value is ApprovalMode {
  return (
    typeof value === "string" &&
    (APPROVAL_MODES as readonly string[]).includes(value)
  );
}

export type DecisionKind =
  | "predicate"
  | "choice"
  | "score"
  | "skill_route"
  | "event_triage"
  | "safety"
  | "approval";

export type DecisionContext = {
  chatId?: string | null;
  missionId?: string | null;
  userId?: string | null;
};

export type PredicateQuestion = {
  instructions: string;
  name: string;
  type: "predicate";
};

export type ChoiceOption = {
  description?: string;
  value: string;
};

export type ChoiceQuestion = {
  choices: ChoiceOption[];
  instructions: string;
  name: string;
  type: "choice";
};

export type ScoreLevel = {
  description?: string;
  label: string;
};

export type ScoreQuestion = {
  instructions: string;
  levels: ScoreLevel[];
  name: string;
  type: "score";
};

export type DecisionQuestion =
  | PredicateQuestion
  | ChoiceQuestion
  | ScoreQuestion;

export type PredicateAnswer = {
  name: string;
  probability: number;
  type: "predicate";
};

export type ChoiceAnswer = {
  choice: string;
  confidence: number;
  name: string;
  probabilities: { probability: number; value: string }[];
  type: "choice";
};

export type ScoreAnswer = {
  confidence: number;
  name: string;
  probabilities: { label: string; probability: number; value: number }[];
  score: number;
  type: "score";
};

export type DecisionAnswer = PredicateAnswer | ChoiceAnswer | ScoreAnswer;

export type DecideSuccess = {
  answers: Record<string, DecisionAnswer>;
  latencyMs: number;
  modelId: string;
  ok: true;
};

export type DecideFailure = {
  error: string;
  latencyMs: number;
  ok: false;
  skipped?: boolean;
};

export type DecideResult = DecideSuccess | DecideFailure;
