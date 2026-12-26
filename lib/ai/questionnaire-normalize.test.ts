import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { shouldContinueAfterQuestionnaire } from "@/lib/ai/questionnaire-continue";
import {
  normalizeQuestionnaireInput,
  parseQuestionnaireInput,
} from "@/lib/ai/questionnaire-normalize";

describe("normalizeQuestionnaireInput", () => {
  it("repairs the shapes models actually send", () => {
    const parsed = parseQuestionnaireInput({
      questions: [
        {
          choices: [
            "Increase sales",
            "Improve product",
            "Other (please specify)",
          ],
          question: "What is your top priority?",
        },
        {
          options: [{ label: "Lead generation" }, { text: "Customer support" }],
          prompt: "Which area next?",
        },
      ],
      title: "Quick questionnaire",
    });
    assert.equal(parsed.success, true);
    if (!parsed.success) {
      return;
    }
    assert.equal(parsed.data.questions.length, 2);
    assert.equal(parsed.data.questions[0]?.name, "what_is_your_top_priority");
    assert.equal(parsed.data.questions[0]?.choices[0]?.value, "increase_sales");
    assert.equal(parsed.data.questions[0]?.allowCustom, true);
    assert.equal(
      parsed.data.questions[1]?.choices[1]?.label,
      "Customer support"
    );
  });

  it("accepts a free-text question with no choices when the owner may type an answer", () => {
    const parsed = parseQuestionnaireInput({
      questions: [
        {
          allowCustom: true,
          choices: [],
          question: "What email should I use?",
        },
      ],
    });
    assert.equal(parsed.success, true);
  });

  it("keeps a single-choice free-text question as free text, not a one-option question", () => {
    const parsed = parseQuestionnaireInput({
      questions: [
        {
          allowCustom: true,
          choices: [{ label: "Enter email", value: "email" }],
          question: "Accountant email?",
        },
      ],
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.deepEqual(parsed.data.questions[0].choices, []);
    }
  });

  it("still refuses a call with fewer than two usable choices", () => {
    const parsed = parseQuestionnaireInput({
      questions: [{ choices: ["Yes"], question: "Only one?" }],
    });
    assert.equal(parsed.success, false);
  });

  it("leaves a well-formed questionnaire unchanged in meaning", () => {
    const input = {
      questions: [
        {
          choices: [
            { label: "Weekly", value: "weekly" },
            { label: "Monthly", value: "monthly" },
          ],
          name: "cadence",
          title: "How often?",
        },
      ],
    };
    assert.deepEqual(
      parseQuestionnaireInput(input).success &&
        parseQuestionnaireInput(input).success,
      true
    );
    const normalized = normalizeQuestionnaireInput(input) as {
      questions: { name: string }[];
    };
    assert.equal(normalized.questions[0]?.name, "cadence");
  });
});

describe("questionnaire continuation", () => {
  it("continues only after real answers, never after an error output", () => {
    assert.equal(
      shouldContinueAfterQuestionnaire({
        output: { answers: [{ name: "cadence" }] },
        state: "output-available",
        type: "tool-askQuestionnaire",
      }),
      true
    );
    assert.equal(
      shouldContinueAfterQuestionnaire({
        output: { error: "Tool askQuestionnaire is not available." },
        state: "output-available",
        type: "tool-askQuestionnaire",
      }),
      false
    );
    assert.equal(
      shouldContinueAfterQuestionnaire({
        state: "input-available",
        type: "tool-askQuestionnaire",
      }),
      false
    );
  });
});
