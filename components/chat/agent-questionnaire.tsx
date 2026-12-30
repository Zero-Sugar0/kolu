"use client";

import type React from "react";
import { useCallback } from "react";
import {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoices,
  QuestionnaireDescription,
  QuestionnaireError,
  QuestionnaireInput,
  QuestionnaireItem,
  QuestionnaireNext,
  QuestionnairePrevious,
  QuestionnaireProgress,
  QuestionnaireSkip,
  QuestionnaireSubmit,
  QuestionnaireTitle,
} from "@/components/ui/questionnaire";
import {
  type AgentQuestion,
  buildAnswers,
  type QuestionAnswer,
  summarizeAnswer,
} from "@/lib/questionnaire/answers";

// The questions the agent asks, shown in the chat one at a time. When the owner sends their answers,
// they go back to the agent, which continues. Once answered, the chat keeps the question and the
// answer, highlighted, so the record stays readable.

export function AgentQuestionnaire({
  onSubmit,
  questions,
  title,
}: {
  onSubmit: (answers: QuestionAnswer[]) => void;
  questions: AgentQuestion[];
  title?: string;
}) {
  const handleSubmit = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const formData = new FormData(event.currentTarget);
      const picked: Record<string, string[]> = {};
      const custom: Record<string, string> = {};
      for (const question of questions) {
        // A value that is one of the choices is a pick. Any other value is the owner's own answer.
        const values = formData.getAll(question.name).map(String);
        const choiceValues = new Set(
          question.choices.map((choice) => choice.value)
        );
        picked[question.name] = values.filter((value) =>
          choiceValues.has(value)
        );
        const typed = values.find((value) => !choiceValues.has(value));
        if (typed !== undefined) {
          custom[question.name] = typed;
        }
      }
      const { answers, missing } = buildAnswers(questions, { custom, picked });
      if (missing.length > 0) {
        return;
      }
      onSubmit(answers);
    },
    [onSubmit, questions]
  );

  if (questions.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        The agent&apos;s questions could not be shown.
      </p>
    );
  }

  return (
    <div className="flex w-full min-w-0 max-w-full flex-col gap-2 rounded-lg border bg-card p-2.5 sm:p-3">
      {title ? <p className="font-medium text-sm">{title}</p> : null}
      <Questionnaire
        className="min-w-0 gap-2"
        defaultItem={questions[0]?.name}
        items={questions}
        onSubmit={handleSubmit}
        shortcuts="letters"
      >
        <QuestionnaireProgress />
        {questions.map((question) => (
          <QuestionnaireItem
            className="gap-3"
            key={question.name}
            multiple={question.multiple ?? false}
            name={question.name}
            required={question.required ?? false}
          >
            <QuestionnaireTitle className="mb-2 text-sm font-medium [&:not(:has(~[data-slot=questionnaire-description]))]:mb-2">
              {question.title}
            </QuestionnaireTitle>
            {question.description ? (
              <QuestionnaireDescription className="text-sm">
                {question.description}
              </QuestionnaireDescription>
            ) : null}
            <QuestionnaireChoices className="gap-1.5">
              {question.choices.map((choice) => (
                <QuestionnaireChoice
                  className="min-h-8 rounded-lg px-2.5 py-1.5 text-sm sm:px-2.5 sm:py-1.5"
                  key={choice.value}
                  value={choice.value}
                >
                  <span className="font-medium text-sm">{choice.label}</span>
                  {choice.description ? (
                    <span className="text-muted-foreground text-xs">
                      {choice.description}
                    </span>
                  ) : null}
                </QuestionnaireChoice>
              ))}
              {question.allowCustom ? (
                <QuestionnaireInput
                  aria-label={question.customLabel ?? "Your own answer"}
                  className="h-8 min-h-8 rounded-lg text-sm sm:min-h-8"
                  placeholder={
                    question.customPlaceholder ?? "Type your own answer…"
                  }
                />
              ) : null}
            </QuestionnaireChoices>
            <QuestionnaireError />
          </QuestionnaireItem>
        ))}
        <QuestionnaireActions className="min-h-8 sm:min-h-8 [&>*]:min-w-0">
          <QuestionnairePrevious className="min-h-8 sm:min-h-8" size="sm" />
          <QuestionnaireSkip className="min-h-8 sm:min-h-8" size="sm" />
          <QuestionnaireNext className="min-h-8 sm:min-h-8" size="sm">
            Next
          </QuestionnaireNext>
          <QuestionnaireSubmit className="min-h-8 sm:min-h-8" size="sm">
            Send answers
          </QuestionnaireSubmit>
        </QuestionnaireActions>
      </Questionnaire>
    </div>
  );
}

// The record once the answers are sent: each question, and the answer given, highlighted.
export function AnsweredQuestionnaire({
  answers,
  title,
}: {
  answers: QuestionAnswer[];
  title?: string;
}) {
  return (
    <div className="flex w-full min-w-0 max-w-full flex-col gap-2 rounded-lg border bg-card p-2.5 sm:p-3">
      {title ? (
        <p className="text-muted-foreground text-xs uppercase tracking-wide">
          {title}
        </p>
      ) : null}
      {answers.map((answer) => (
        <div className="flex min-w-0 flex-col gap-1" key={answer.name}>
          <p className="min-w-0 break-words font-medium text-sm">
            {answer.title}
          </p>
          <p className="min-w-0 break-words rounded-lg bg-muted/60 px-2 py-1 text-sm">
            {summarizeAnswer(answer)}
          </p>
        </div>
      ))}
    </div>
  );
}

// A pending questionnaire tied to its tool call: sending the answers returns them to the agent.
export function PendingQuestionnaire({
  addToolResult,
  questions,
  title,
  toolCallId,
}: {
  addToolResult: (result: {
    output: unknown;
    tool: "askQuestionnaire";
    toolCallId: string;
  }) => void;
  questions: AgentQuestion[];
  title?: string;
  toolCallId: string;
}) {
  const onSubmit = useCallback(
    (answers: QuestionAnswer[]) =>
      addToolResult({
        output: { answers },
        tool: "askQuestionnaire",
        toolCallId,
      }),
    [addToolResult, toolCallId]
  );
  return (
    <AgentQuestionnaire
      onSubmit={onSubmit}
      questions={questions}
      title={title}
    />
  );
}
