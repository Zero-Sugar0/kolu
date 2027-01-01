import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { triageEvent } from "./event-triage";
import {
  enableDecisions,
  mockDecisionFailure,
  mockDecisionTransport,
  resetDecisionTransport,
  restoreEnv,
  snapshotEnv,
} from "./test-helpers";

const saved = snapshotEnv();

describe("event triage", () => {
  beforeEach(() => {
    enableDecisions();
  });

  afterEach(() => {
    resetDecisionTransport();
    restoreEnv(saved);
  });

  it("makes zero calls and never skips when decisions are off", async () => {
    process.env.DECISIONS_ENABLED = "0";
    const { calls } = mockDecisionTransport(() => ({ answers: [] }));
    const result = await triageEvent({
      payload: { text: "hello" },
      source: "gmail",
      triggerSlug: "GMAIL_NEW_EMAIL",
      userId: "user-1",
    });
    assert.equal(result.skip, false);
    assert.equal(calls.length, 0);
  });

  it("fails open when the gateway errors", async () => {
    mockDecisionFailure(new Error("timeout"));
    const result = await triageEvent({
      payload: { text: "hello" },
      source: "gmail",
      triggerSlug: "GMAIL_NEW_EMAIL",
      userId: "user-1",
    });
    assert.equal(result.skip, false);
  });

  it("skips only high-confidence ignore or spam", async () => {
    mockDecisionTransport((body) => {
      const { questions } = body as {
        questions: { name: string; type: string }[];
      };
      if (questions.some((question) => question.name === "injection")) {
        return {
          answers: [
            { name: "injection", probability: 0.01, type: "predicate" },
          ],
        };
      }
      return {
        answers: [
          { name: "actionable", probability: 0.05, type: "predicate" },
          {
            choice: "spam",
            confidence: 0.95,
            name: "triage",
            probabilities: [{ probability: 0.95, value: "spam" }],
            type: "choice",
          },
          {
            confidence: 0.8,
            name: "urgency",
            score: 0.2,
            type: "score",
          },
        ],
      };
    });
    const result = await triageEvent({
      payload: { text: "buy now" },
      source: "gmail",
      triggerSlug: "GMAIL_NEW_EMAIL",
      userId: "user-1",
    });
    assert.equal(result.skip, true);
  });

  it("does not skip below the ignore threshold", async () => {
    mockDecisionTransport((body) => {
      const { questions } = body as { questions: { name: string }[] };
      if (questions.some((question) => question.name === "injection")) {
        return {
          answers: [
            { name: "injection", probability: 0.01, type: "predicate" },
          ],
        };
      }
      return {
        answers: [
          { name: "actionable", probability: 0.2, type: "predicate" },
          {
            choice: "ignore",
            confidence: 0.89,
            name: "triage",
            probabilities: [{ probability: 0.89, value: "ignore" }],
            type: "choice",
          },
          { confidence: 0.5, name: "urgency", score: 1, type: "score" },
        ],
      };
    });
    const result = await triageEvent({
      payload: { text: "newsletter" },
      source: "gmail",
      triggerSlug: "GMAIL_NEW_EMAIL",
      userId: "user-1",
    });
    assert.equal(result.skip, false);
  });

  it("never skips an urgent FYI event", async () => {
    mockDecisionTransport((body) => {
      const { questions } = body as { questions: { name: string }[] };
      if (questions.some((question) => question.name === "injection")) {
        return {
          answers: [
            { name: "injection", probability: 0.01, type: "predicate" },
          ],
        };
      }
      return {
        answers: [
          { name: "actionable", probability: 0.05, type: "predicate" },
          {
            choice: "fyi",
            confidence: 0.97,
            name: "triage",
            probabilities: [{ probability: 0.97, value: "fyi" }],
            type: "choice",
          },
          { confidence: 0.9, name: "urgency", score: 1.8, type: "score" },
        ],
      };
    });
    const result = await triageEvent({
      payload: { text: "customer is waiting" },
      source: "gmail",
      triggerSlug: "GMAIL_NEW_EMAIL",
      userId: "user-1",
    });
    assert.equal(result.skip, false);
    assert.equal(result.urgent, true);
  });

  it("skips a low-value FYI before a run starts", async () => {
    mockDecisionTransport((body) => {
      const { questions } = body as { questions: { name: string }[] };
      if (questions.some((question) => question.name === "injection")) {
        return {
          answers: [
            { name: "injection", probability: 0.01, type: "predicate" },
          ],
        };
      }
      return {
        answers: [
          { name: "actionable", probability: 0.04, type: "predicate" },
          {
            choice: "fyi",
            confidence: 0.96,
            name: "triage",
            probabilities: [{ probability: 0.96, value: "fyi" }],
            type: "choice",
          },
          { confidence: 0.8, name: "urgency", score: 0.2, type: "score" },
        ],
      };
    });
    const result = await triageEvent({
      payload: { text: "newsletter" },
      source: "gmail",
      triggerSlug: "GMAIL_NEW_EMAIL",
      userId: "user-1",
    });
    assert.equal(result.skip, true);
  });

  it("does not skip in shadow mode", async () => {
    process.env.DECISIONS_SHADOW_MODE = "true";
    mockDecisionTransport((body) => {
      const { questions } = body as { questions: { name: string }[] };
      if (questions.some((question) => question.name === "injection")) {
        return {
          answers: [
            { name: "injection", probability: 0.01, type: "predicate" },
          ],
        };
      }
      return {
        answers: [
          { name: "actionable", probability: 0.01, type: "predicate" },
          {
            choice: "spam",
            confidence: 0.99,
            name: "triage",
            probabilities: [{ probability: 0.99, value: "spam" }],
            type: "choice",
          },
          { confidence: 0.9, name: "urgency", score: 0, type: "score" },
        ],
      };
    });
    const result = await triageEvent({
      payload: { text: "spam" },
      source: "gmail",
      triggerSlug: "GMAIL_NEW_EMAIL",
      userId: "user-1",
    });
    assert.equal(result.skip, false);
  });
});
