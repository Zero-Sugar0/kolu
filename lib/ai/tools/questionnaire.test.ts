import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { askQuestionnaireTool } from "@/lib/ai/tools/questionnaire";

const question = (name: string) => ({
  choices: [
    { label: "Yes", value: "yes" },
    { label: "No", value: "no" },
  ],
  name,
  title: `Question ${name}?`,
});

// The tool's input schema, checked the way the model's input is checked.
const schema = askQuestionnaireTool.inputSchema as unknown as {
  safeParse: (value: unknown) => { success: boolean };
};

describe("askQuestionnaire input", () => {
  it("accepts up to six questions with their own names", () => {
    const six = ["a", "b", "c", "d", "e", "f"].map(question);
    assert.equal(schema.safeParse({ questions: six }).success, true);
  });

  it("refuses more than six questions", () => {
    const seven = ["a", "b", "c", "d", "e", "f", "g"].map(question);
    assert.equal(schema.safeParse({ questions: seven }).success, false);
  });

  it("refuses two questions with the same name, so each answer is unambiguous", () => {
    assert.equal(
      schema.safeParse({ questions: [question("a"), question("a")] }).success,
      false
    );
  });

  it("refuses a question with fewer than two choices", () => {
    const bad = {
      ...question("a"),
      choices: [{ label: "Only", value: "only" }],
    };
    assert.equal(schema.safeParse({ questions: [bad] }).success, false);
  });
});
