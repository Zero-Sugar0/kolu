import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  type AgentQuestion,
  buildAnswers,
  summarizeAnswer,
} from "@/lib/questionnaire/answers";

const questions: AgentQuestion[] = [
  {
    allowCustom: true,
    choices: [
      { label: "Tool call timeline", value: "tool-calls" },
      { label: "Approval checkpoints", value: "approvals" },
    ],
    name: "direction",
    required: true,
    title: "What should the agent build next?",
  },
  {
    choices: [
      { label: "Progress", value: "progress" },
      { label: "Risks", value: "risks" },
    ],
    multiple: true,
    name: "signals",
    title: "What should updates include?",
  },
];

describe("buildAnswers", () => {
  it("keeps the labels picked and the owner's own text", () => {
    const { answers, missing } = buildAnswers(questions, {
      custom: { direction: "  Something else  " },
      picked: { direction: ["approvals"], signals: ["progress", "risks"] },
    });
    assert.deepEqual(missing, []);
    assert.deepEqual(answers[0].selected, ["Approval checkpoints"]);
    assert.equal(answers[0].custom, "Something else");
    assert.deepEqual(answers[1].selected, ["Progress", "Risks"]);
  });

  it("flags a required question with no choice and no text", () => {
    const { missing } = buildAnswers(questions, { custom: {}, picked: {} });
    assert.deepEqual(missing, ["direction"]);
  });

  it("does not flag an optional question left empty", () => {
    const { missing } = buildAnswers(questions, {
      custom: { direction: "x" },
      picked: {},
    });
    assert.deepEqual(missing, []);
  });
});

describe("summarizeAnswer", () => {
  it("joins the picked labels and the owner's text, or says there was no answer", () => {
    assert.equal(
      summarizeAnswer({
        custom: "Own idea",
        name: "d",
        selected: ["Progress"],
        title: "t",
      }),
      "Progress, Own idea"
    );
    assert.equal(
      summarizeAnswer({ custom: null, name: "d", selected: [], title: "t" }),
      "No answer"
    );
  });
});
