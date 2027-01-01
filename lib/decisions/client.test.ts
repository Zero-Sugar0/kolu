import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { decide } from "./client";
import {
  enableDecisions,
  mockDecisionFailure,
  mockDecisionTransport,
  resetDecisionTransport,
  restoreEnv,
  snapshotEnv,
} from "./test-helpers";

const saved = snapshotEnv();

describe("decision client", () => {
  beforeEach(() => {
    enableDecisions();
  });

  afterEach(() => {
    resetDecisionTransport();
    restoreEnv(saved);
  });

  it("makes zero network calls when DECISIONS_ENABLED=0", async () => {
    process.env.DECISIONS_ENABLED = "0";
    const { calls } = mockDecisionTransport(() => ({ answers: [] }));
    const result = await decide({
      questions: [
        {
          instructions: "Is this safe?",
          name: "safe",
          type: "predicate",
        },
      ],
      state: "hello",
    });
    assert.equal(result.ok, false);
    assert.equal(result.ok ? false : result.skipped, true);
    assert.equal(calls.length, 0);
  });

  it("posts the OpenAI-compatible decisions body and parses answers", async () => {
    const { calls } = mockDecisionTransport(() => ({
      answers: [{ name: "safe", probability: 0.97, type: "predicate" }],
      model: "typesafe-ai/jev-1.16.0",
    }));
    const result = await decide({
      questions: [
        {
          instructions: "Is this safe?",
          name: "safe",
          type: "predicate",
        },
      ],
      state: "routine CRM update",
    });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.answers.safe?.type, "predicate");
      if (result.answers.safe?.type === "predicate") {
        assert.equal(result.answers.safe.probability, 0.97);
      }
    }
    assert.equal(calls.length, 1);
    const body = calls[0]?.body as {
      input: string;
      model: string;
      providerOptions: { gateway: { zeroDataRetention: boolean } };
    };
    assert.equal(body.input, "routine CRM update");
    assert.equal(body.model, "typesafe-ai/jev-1.16.0");
    assert.equal(body.providerOptions.gateway.zeroDataRetention, true);
  });

  it("fails closed to the caller when the gateway times out", async () => {
    mockDecisionFailure(new Error("The operation was aborted"));
    const result = await decide({
      questions: [
        {
          instructions: "Is this safe?",
          name: "safe",
          type: "predicate",
        },
      ],
      state: "hello",
    });
    assert.equal(result.ok, false);
  });

  it("retries once after a timeout and then succeeds", async () => {
    let attempts = 0;
    const { calls } = mockDecisionTransport(() => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("The operation was aborted");
      }
      return {
        answers: [{ name: "safe", probability: 0.97, type: "predicate" }],
      };
    });
    const result = await decide({
      questions: [
        {
          instructions: "Is this safe?",
          name: "safe",
          type: "predicate",
        },
      ],
      state: "hello",
    });
    assert.equal(result.ok, true);
    assert.equal(calls.length, 2);
  });

  it("turns on long context only when asked", async () => {
    const { calls } = mockDecisionTransport(() => ({
      answers: [{ name: "safe", probability: 0.9, type: "predicate" }],
    }));
    await decide({
      longContext: true,
      questions: [
        {
          instructions: "Is this safe?",
          name: "safe",
          type: "predicate",
        },
      ],
      state: "long history",
    });
    const body = calls[0]?.body as {
      providerOptions: { typesafe?: { longContext?: boolean } };
    };
    assert.equal(body.providerOptions.typesafe?.longContext, true);
  });
});
