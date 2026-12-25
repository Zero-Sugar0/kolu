import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mergeQuestionnaireAnswers } from "./questionnaire-persist";

describe("mergeQuestionnaireAnswers", () => {
  it("copies submitted answers onto the saved waiting questionnaire", () => {
    const saved = [
      {
        id: "a1",
        parts: [
          {
            input: { questions: [] },
            state: "input-available",
            toolCallId: "q1",
            type: "tool-askQuestionnaire",
          },
        ],
      },
    ];
    const incoming = [
      {
        id: "a1",
        parts: [
          {
            output: {
              answers: [
                {
                  custom: null,
                  name: "goal",
                  selected: ["Boost sales volume"],
                  title: "Goal?",
                },
              ],
            },
            state: "output-available",
            toolCallId: "q1",
            type: "tool-askQuestionnaire",
          },
        ],
      },
    ];
    const merged = mergeQuestionnaireAnswers(saved, incoming);
    const answered = merged[0]?.parts[0] as
      | { output?: { answers?: { name: string }[] }; state?: string }
      | undefined;
    assert.equal(answered?.state, "output-available");
    assert.equal(answered?.output?.answers?.[0]?.name, "goal");
  });

  it("leaves a waiting questionnaire alone when no answers arrived", () => {
    const saved = [
      {
        id: "a1",
        parts: [
          {
            state: "input-available",
            toolCallId: "q1",
            type: "tool-askQuestionnaire",
          },
        ],
      },
    ];
    assert.equal(
      mergeQuestionnaireAnswers(saved, saved)[0]?.parts[0]?.state,
      "input-available"
    );
  });
});
