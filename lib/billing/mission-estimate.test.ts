import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MISSION_ESTIMATE_STEPS_PER_CYCLE,
  missionCreditEstimate,
} from "./credit-rules";

describe("missionCreditEstimate", () => {
  it("prices a cycle as its model steps at the model's tier", () => {
    const cheap = missionCreditEstimate({
      cycleEveryMinutes: 1440,
      maxCycles: 30,
      modelId: "openai/gpt-6-luna",
    });
    assert.equal(cheap.creditsPerStep, 1);
    assert.equal(cheap.creditsPerCycle, MISSION_ESTIMATE_STEPS_PER_CYCLE);
    assert.equal(cheap.cycles, 30);
    assert.equal(cheap.totalCredits, 30 * MISSION_ESTIMATE_STEPS_PER_CYCLE);
  });

  it("scales with the tier, so a frontier mission costs more than a cheap one", () => {
    const frontier = missionCreditEstimate({
      cycleEveryMinutes: 1440,
      maxCycles: 30,
      modelId: "openai/gpt-6.2-astra",
    });
    assert.equal(frontier.creditsPerStep, 27);
    assert.equal(
      frontier.totalCredits,
      27 * MISSION_ESTIMATE_STEPS_PER_CYCLE * 30
    );
  });

  it("caps the cycles at what fits in a month", () => {
    const hourly = missionCreditEstimate({
      cycleEveryMinutes: 60,
      maxCycles: 200,
      modelId: "openai/gpt-6-luna",
    });
    assert.equal(hourly.cycles, 200);
    const everyMinute = missionCreditEstimate({
      cycleEveryMinutes: 1,
      maxCycles: 200,
      modelId: "openai/gpt-6-luna",
    });
    assert.equal(everyMinute.cycles, 200);
    const monthly = missionCreditEstimate({
      cycleEveryMinutes: 43_200,
      maxCycles: 200,
      modelId: "openai/gpt-6-luna",
    });
    assert.equal(monthly.cycles, 1);
  });

  it("estimates zero for a model with no tier", () => {
    const untiered = missionCreditEstimate({
      cycleEveryMinutes: 1440,
      maxCycles: 30,
      modelId: "unknown/model",
    });
    assert.equal(untiered.creditsPerStep, 0);
    assert.equal(untiered.totalCredits, 0);
  });
});
