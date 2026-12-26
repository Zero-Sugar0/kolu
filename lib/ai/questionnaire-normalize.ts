import {
  type QuestionnaireInput,
  questionnaireInputSchema,
} from "@/lib/ai/questionnaire-schema";

type Raw = Record<string, unknown>;

const OTHER_CHOICE = /^(other|something else)\b/i;

function asRecord(value: unknown): Raw | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Raw)
    : null;
}

function asList(value: unknown): unknown[] | null {
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
  return null;
}

function slug(value: string, fallback: string): string {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
  if (/^[a-z][a-z0-9_]{0,39}$/.test(cleaned)) {
    return cleaned;
  }
  return fallback;
}

function unique(base: string, used: Set<string>, fallback: string): string {
  const name = slug(base, fallback);
  if (!used.has(name)) {
    used.add(name);
    return name;
  }
  for (let i = 2; i < 50; i += 1) {
    const next = `${name.slice(0, 36)}_${i}`;
    if (!used.has(next)) {
      used.add(next);
      return next;
    }
  }
  used.add(fallback);
  return fallback;
}

function textOf(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== ""
    ? value.trim()
    : undefined;
}

function normalizeChoice(
  raw: unknown,
  index: number,
  used: Set<string>
): { description?: string; label: string; value: string } | null {
  if (typeof raw === "string" && raw.trim() !== "") {
    const label = raw.trim().slice(0, 120);
    return { label, value: unique(label, used, `choice_${index + 1}`) };
  }
  const choice = asRecord(raw);
  if (!choice) {
    return null;
  }
  const label =
    textOf(choice.label) ??
    textOf(choice.text) ??
    textOf(choice.title) ??
    textOf(choice.value);
  if (!label) {
    return null;
  }
  const value = unique(
    textOf(choice.value) ?? label,
    used,
    `choice_${index + 1}`
  );
  const description = textOf(choice.description);
  return description
    ? {
        description: description.slice(0, 200),
        label: label.slice(0, 120),
        value,
      }
    : { label: label.slice(0, 120), value };
}

function normalizeQuestion(
  raw: unknown,
  index: number,
  usedNames: Set<string>
): Raw | null {
  const question = asRecord(raw);
  if (!question) {
    return null;
  }
  const title =
    textOf(question.title) ??
    textOf(question.question) ??
    textOf(question.prompt) ??
    textOf(question.text);
  if (!title) {
    return null;
  }
  const rawChoices =
    asList(question.choices) ??
    asList(question.options) ??
    asList(question.answers) ??
    [];
  const usedValues = new Set<string>();
  const choices = rawChoices
    .map((choice, choiceIndex) =>
      normalizeChoice(choice, choiceIndex, usedValues)
    )
    .filter((choice) => choice !== null)
    .slice(0, 8);
  // A free-text question (allowCustom with no usable choices) is kept as it is; a question with one
  // choice and no free text is not a question the owner can answer, so it is refused.
  const askedFreeText = question.allowCustom === true;
  if (choices.length < 2 && !askedFreeText) {
    return null;
  }
  const keptChoices = choices.length >= 2 ? choices : [];
  const allowCustom =
    askedFreeText ||
    keptChoices.length === 0 ||
    choices.some(
      (choice) =>
        OTHER_CHOICE.test(choice.label) || /please specify/i.test(choice.label)
    );
  return {
    allowCustom: allowCustom || undefined,
    choices: keptChoices,
    customLabel: textOf(question.customLabel),
    customPlaceholder: textOf(question.customPlaceholder),
    description: textOf(question.description)?.slice(0, 240),
    multiple: question.multiple === true || undefined,
    name: unique(
      textOf(question.name) ?? title,
      usedNames,
      `question_${index + 1}`
    ),
    required: question.required === true || undefined,
    title: title.slice(0, 200),
  };
}

// Models omit names and values, send choices as strings, or use "question"
// instead of "title". Repair those shapes so a real questionnaire can be drawn.
export function normalizeQuestionnaireInput(raw: unknown): unknown {
  const input =
    typeof raw === "string"
      ? (() => {
          try {
            return JSON.parse(raw) as unknown;
          } catch {
            return raw;
          }
        })()
      : raw;
  const record = asRecord(input);
  if (!record) {
    return raw;
  }
  const list = asList(record.questions) ?? asList(record.items);
  if (!list) {
    return raw;
  }
  const usedNames = new Set<string>();
  const questions = list
    .map((question, index) => normalizeQuestion(question, index, usedNames))
    .filter((question) => question !== null)
    .slice(0, 6);
  return {
    questions,
    title: textOf(record.title)?.slice(0, 120),
  };
}

export function parseQuestionnaireInput(
  raw: unknown
): { success: true; data: QuestionnaireInput } | { success: false } {
  const parsed = questionnaireInputSchema.safeParse(
    normalizeQuestionnaireInput(raw)
  );
  return parsed.success
    ? { data: parsed.data, success: true }
    : { success: false };
}

export function questionnaireHasAnswers(output: unknown): boolean {
  const record = asRecord(output);
  return Array.isArray(record?.answers);
}
