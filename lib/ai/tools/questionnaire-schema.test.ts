import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { questionnaireInputSchema } from "@/lib/ai/questionnaire-schema";

const question = {
  choices: [
    { label: "Weekly", value: "weekly" },
    { label: "Monthly", value: "monthly" },
  ],
  name: "cadence",
  title: "How often?",
};

describe("the questionnaire the chat will draw", () => {
  it("accepts a well-formed questionnaire", () => {
    const parsed = questionnaireInputSchema.safeParse({
      questions: [question],
      title: "Reports",
    });
    assert.equal(parsed.success, true);
  });

  it("refuses a call with no questions, which used to crash the page", () => {
    assert.equal(questionnaireInputSchema.safeParse({}).success, false);
    assert.equal(
      questionnaireInputSchema.safeParse({ title: "Reports" }).success,
      false
    );
  });

  it("refuses questions sent as text, and an empty list", () => {
    assert.equal(
      questionnaireInputSchema.safeParse({ questions: "[]" }).success,
      false
    );
    assert.equal(
      questionnaireInputSchema.safeParse({ questions: [] }).success,
      false
    );
  });

  it("refuses a question with fewer than two choices, or two questions with one name", () => {
    assert.equal(
      questionnaireInputSchema.safeParse({
        questions: [{ ...question, choices: [question.choices[0]] }],
      }).success,
      false
    );
    assert.equal(
      questionnaireInputSchema.safeParse({ questions: [question, question] })
        .success,
      false
    );
  });
});
