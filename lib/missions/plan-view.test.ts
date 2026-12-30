import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { describePlan } from "@/lib/missions/plan-view";

const planId = "11111111-1111-4111-8111-111111111111";
const gatherId = "22222222-2222-4222-8222-222222222222";
const draftId = "33333333-3333-4333-8333-333333333333";

describe("describePlan", () => {
  it("asks for a plan first when there is none", () => {
    assert.match(describePlan(null), /missionPlan/);
  });

  it("points at the first open step and not at finishing", () => {
    const text = describePlan({
      plan: { id: planId, objective: "x" },
      steps: [
        {
          id: gatherId,
          position: 1,
          status: "done",
          title: "Gather leads",
        },
        {
          id: draftId,
          position: 2,
          status: "open",
          title: "Draft the email",
        },
      ],
    });
    assert.match(text, /planId: 11111111-1111-4111-8111-111111111111/);
    assert.match(
      text,
      /2\. \[open\] Draft the email \(stepId: 33333333-3333-4333-8333-333333333333\)/
    );
    assert.match(text, /Work the first open step/);
    assert.match(text, /passing that exact stepId/);
    assert.doesNotMatch(text, /Every step is done/);
  });

  it("renders the plan id and each step id for updatePlanStep", () => {
    const text = describePlan({
      plan: { id: planId, objective: "x" },
      steps: [
        {
          id: gatherId,
          position: 1,
          status: "in_progress",
          title: "Gather leads",
        },
      ],
    });
    assert.match(
      text,
      /1\. \[in_progress\] Gather leads \(stepId: 22222222-2222-4222-8222-222222222222\)/
    );
    assert.match(text, /updatePlanStep/);
    assert.match(text, /passing that exact stepId/);
  });

  it("says to finish when every step is done", () => {
    const text = describePlan({
      plan: { id: planId, objective: "x" },
      steps: [
        {
          id: gatherId,
          position: 1,
          status: "done",
          title: "Gather leads",
        },
      ],
    });
    assert.match(text, /Every step is done/);
    assert.match(text, /stepId: 22222222-2222-4222-8222-222222222222/);
  });
});
