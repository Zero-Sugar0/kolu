import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  partitionSkillsForChoice,
  type RoutableSkill,
  routeSkill,
} from "./skill-router";
import {
  enableDecisions,
  mockDecisionFailure,
  mockDecisionTransport,
  resetDecisionTransport,
  restoreEnv,
  snapshotEnv,
} from "./test-helpers";

const saved = snapshotEnv();

function skills(count: number): RoutableSkill[] {
  return Array.from({ length: count }, (_, index) => ({
    description: `Skill number ${index}`,
    name: `skill-${String(index).padStart(3, "0")}`,
  }));
}

describe("skill router", () => {
  beforeEach(() => {
    enableDecisions();
  });

  afterEach(() => {
    resetDecisionTransport();
    restoreEnv(saved);
  });

  it("makes zero calls when decisions are off", async () => {
    process.env.DECISIONS_ENABLED = "0";
    const { calls } = mockDecisionTransport(() => ({ answers: [] }));
    const result = await routeSkill("send a gmail", {}, skills(3));
    assert.equal(result, null);
    assert.equal(calls.length, 0);
  });

  it("fails open when the gateway errors", async () => {
    mockDecisionFailure(new Error("timeout"));
    const result = await routeSkill("send a gmail", {}, skills(3));
    assert.equal(result, null);
  });

  it("uses two-level category routing when there are more than 255 skills", async () => {
    const catalog = skills(260);
    const groups = partitionSkillsForChoice(catalog);
    assert.ok(groups.size > 1);
    const { calls } = mockDecisionTransport((body) => {
      const { questions } = body as {
        questions: { choices: { value: string }[]; name: string }[];
      };
      const [question] = questions;
      if (question?.name === "category") {
        const choice =
          question.choices.find((entry) => entry.value !== "none")?.value ??
          "none";
        return {
          answers: [
            {
              choice,
              confidence: 0.91,
              name: "category",
              probabilities: [{ probability: 0.91, value: choice }],
              type: "choice",
            },
          ],
        };
      }
      const skillChoice =
        question?.choices.find((entry) => entry.value !== "none")?.value ??
        "none";
      return {
        answers: [
          {
            choice: skillChoice,
            confidence: 0.88,
            name: "skill",
            probabilities: [{ probability: 0.88, value: skillChoice }],
            type: "choice",
          },
        ],
      };
    });
    const result = await routeSkill("do the numbered skill", {}, catalog);
    assert.equal(calls.length, 2);
    assert.ok(result?.skillName.startsWith("skill-"));
    const first = calls[0]?.body as { questions: { choices: unknown[] }[] };
    assert.ok((first.questions[0]?.choices.length ?? 0) <= 255);
  });

  it("does not surface a skill below the route threshold", async () => {
    mockDecisionTransport(() => ({
      answers: [
        {
          choice: "gmail",
          confidence: 0.69,
          name: "skill",
          probabilities: [{ probability: 0.69, value: "gmail" }],
          type: "choice",
        },
      ],
    }));
    const result = await routeSkill("email", {}, [
      { description: "Gmail", name: "gmail" },
    ]);
    assert.equal(result, null);
  });

  it("respects a confident none and does not use keyword fallback", async () => {
    mockDecisionTransport(() => ({
      answers: [
        {
          choice: "none",
          confidence: 0.94,
          name: "category",
          probabilities: [{ probability: 0.94, value: "none" }],
          type: "choice",
        },
      ],
    }));
    const result = await routeSkill("send a gmail invoice reminder", {}, [
      {
        description: "Send Gmail messages and invoice reminders",
        name: "gmail",
      },
      { description: "Calendar events", name: "calendar" },
    ]);
    assert.equal(result, null);
  });

  it("does not narrow to a low-confidence category", async () => {
    const { calls } = mockDecisionTransport(() => ({
      answers: [
        {
          choice: "email",
          confidence: 0.4,
          name: "category",
          probabilities: [{ probability: 0.4, value: "email" }],
          type: "choice",
        },
      ],
    }));
    const result = await routeSkill("send a gmail invoice reminder", {}, [
      {
        description: "Send Gmail messages and invoice reminders",
        name: "gmail",
      },
      { description: "Calendar events", name: "calendar" },
    ]);
    assert.equal(result, null);
    assert.equal(calls.length, 1);
  });

  it("falls back to a unique keyword match when Jev is unavailable", async () => {
    mockDecisionFailure(new Error("timeout"));
    const result = await routeSkill("send a gmail invoice reminder", {}, [
      {
        description: "Send Gmail messages and invoice reminders",
        name: "gmail",
      },
      { description: "Calendar events", name: "calendar" },
    ]);
    assert.equal(result?.skillName, "gmail");
  });

  it("asks Jev with category names and skill descriptions only", async () => {
    const { calls } = mockDecisionTransport((body) => {
      const { questions } = body as {
        questions: { name: string }[];
      };
      if (questions[0]?.name === "category") {
        return {
          answers: [
            {
              choice: "email",
              confidence: 0.93,
              name: "category",
              probabilities: [{ probability: 0.93, value: "email" }],
              type: "choice",
            },
          ],
        };
      }
      return {
        answers: [
          {
            choice: "gmail",
            confidence: 0.91,
            name: "skill",
            probabilities: [{ probability: 0.91, value: "gmail" }],
            type: "choice",
          },
        ],
      };
    });
    const result = await routeSkill("reply to the latest gmail", {}, [
      { description: "Read and send Gmail.", name: "gmail" },
      { description: "Create calendar events.", name: "google-calendar" },
    ]);
    assert.equal(result?.skillName, "gmail");
    const first = calls[0]?.body as {
      input: string;
      questions: { choices: { description?: string; value: string }[] }[];
    };
    assert.equal(
      first.questions[0]?.choices.some((choice) => choice.value === "email"),
      true
    );
    assert.equal(first.input.includes("SKILL.md"), false);
    const second = calls[1]?.body as {
      questions: { choices: { description?: string; value: string }[] }[];
    };
    assert.equal(
      second.questions[0]?.choices.some((choice) => choice.value === "gmail"),
      true
    );
    assert.equal(JSON.stringify(second).includes("full skill body"), false);
  });

  it("logs in shadow mode and does not change routing", async () => {
    process.env.DECISIONS_SHADOW_MODE = "1";
    mockDecisionTransport(() => ({
      answers: [
        {
          choice: "gmail",
          confidence: 0.99,
          name: "skill",
          probabilities: [{ probability: 0.99, value: "gmail" }],
          type: "choice",
        },
      ],
    }));
    const result = await routeSkill("email", {}, [
      { description: "Gmail", name: "gmail" },
    ]);
    assert.equal(result, null);
  });
});
