import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  DEFAULT_DECISION_MODEL,
  DEFAULT_DECISION_TIMEOUT_MS,
  decisionModelId,
  decisionTimeoutMs,
  isDecisionsEnabled,
  isDecisionsShadowMode,
} from "./config";
import { restoreEnv, snapshotEnv } from "./test-helpers";

const saved = snapshotEnv();

describe("decisions config", () => {
  beforeEach(() => {
    delete process.env.DECISIONS_ENABLED;
    delete process.env.DECISIONS_SHADOW_MODE;
    delete process.env.DECISION_MODEL;
    delete process.env.DECISION_TIMEOUT_MS;
  });

  afterEach(() => {
    restoreEnv(saved);
  });

  it("is on by default and turns off only for 0 or false", () => {
    assert.equal(isDecisionsEnabled(), true);
    process.env.DECISIONS_ENABLED = "1";
    assert.equal(isDecisionsEnabled(), true);
    process.env.DECISIONS_ENABLED = "true";
    assert.equal(isDecisionsEnabled(), true);
    process.env.DECISIONS_ENABLED = "0";
    assert.equal(isDecisionsEnabled(), false);
    process.env.DECISIONS_ENABLED = "false";
    assert.equal(isDecisionsEnabled(), false);
    process.env.DECISIONS_ENABLED = "FALSE";
    assert.equal(isDecisionsEnabled(), false);
  });

  it("keeps shadow mode off unless 1 or true", () => {
    assert.equal(isDecisionsShadowMode(), false);
    process.env.DECISIONS_SHADOW_MODE = "1";
    assert.equal(isDecisionsShadowMode(), true);
    process.env.DECISIONS_SHADOW_MODE = "true";
    assert.equal(isDecisionsShadowMode(), true);
    process.env.DECISIONS_SHADOW_MODE = "0";
    assert.equal(isDecisionsShadowMode(), false);
  });

  it("defaults the model to Jev 1.16 LTS and the timeout to 1500ms", () => {
    assert.equal(decisionModelId(), DEFAULT_DECISION_MODEL);
    assert.equal(decisionModelId(), "typesafe-ai/jev-1.16.0");
    assert.equal(decisionTimeoutMs(), DEFAULT_DECISION_TIMEOUT_MS);
    process.env.DECISION_MODEL = "openai/gpt-6-luna-decisions";
    process.env.DECISION_TIMEOUT_MS = "250";
    assert.equal(decisionModelId(), "openai/gpt-6-luna-decisions");
    assert.equal(decisionTimeoutMs(), 250);
  });
});
