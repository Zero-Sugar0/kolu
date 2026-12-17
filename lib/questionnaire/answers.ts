// The questions the agent asks, and the answers the owner gives. Pure, so the answers and the
// required-question check are tested without the UI.

export type QuestionChoice = {
  description?: string;
  label: string;
  value: string;
};

export type AgentQuestion = {
  allowCustom?: boolean;
  choices: QuestionChoice[];
  customLabel?: string;
  customPlaceholder?: string;
  description?: string;
  multiple?: boolean;
  name: string;
  required?: boolean;
  title: string;
};

// One answer per question: the labels picked, and any text the owner typed as their own answer.
export type QuestionAnswer = {
  custom: string | null;
  name: string;
  selected: string[];
  title: string;
};

export function buildAnswers(
  questions: AgentQuestion[],
  values: {
    custom: Record<string, string | undefined>;
    picked: Record<string, string[] | undefined>;
  }
): { answers: QuestionAnswer[]; missing: string[] } {
  const missing: string[] = [];
  const answers = questions.map((question) => {
    const picked = values.picked[question.name] ?? [];
    const selected = question.choices
      .filter((choice) => picked.includes(choice.value))
      .map((choice) => choice.label);
    const custom = question.allowCustom
      ? (values.custom[question.name] ?? "").trim() || null
      : null;
    if (question.required && selected.length === 0 && !custom) {
      missing.push(question.name);
    }
    return { custom, name: question.name, selected, title: question.title };
  });
  return { answers, missing };
}

// A short line for each answer, for the chat's summary.
export function summarizeAnswer(answer: QuestionAnswer): string {
  const parts = [...answer.selected, ...(answer.custom ? [answer.custom] : [])];
  return parts.length > 0 ? parts.join(", ") : "No answer";
}
